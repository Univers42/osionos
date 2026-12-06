// Keeps bridge->BaaS connections alive and warm, and bounds how many it opens.
// Live, the BaaS is reached through the grobase link (socat on mini-baas-kong:8000, one TLS
// session to the VM per TCP connection, accept backlog 5). Measured 2026-12-06 from the
// bridge's network: a new connection costs 14-25 ms when 1-10 open at once, but 8 of 20
// simultaneous connects waited 1005 ms (listen-queue overflow, SYN retransmit; the link's
// netns counted ListenOverflows 59). One page create fires 3-4 concurrent BaaS calls, so an
// unbounded pool turned a 5-request burst into ~20 simultaneous connects and a 1 s answer.
// Undici frees a socket one tick after the body resolves, so a call dispatched right after
// another opens a new connection; the ping warms the whole pool so those land on warm ones.
// Each warm socket idles at most pingEveryMs (30 s) < keepAliveMs (50 s): the grobase WAF's
// nginx closes idle connections at 60 s.
//
// Caveat: the pool cap equals the warm count (10): a burst needing more than 10 concurrent
// calls queues on the warm sockets instead of connecting, which costs one call latency per
// round (bench: tests/bridge/bench/baas-burst.bench.mjs) and counts against the caller's 8 s
// fetch deadline; ten calls stuck on a stalled far end starve the rest until they time out.
// 10 is the widest simultaneous connect measured safe through the link, not a tuned optimum:
// raise it with the link's backlog. The ping costs 10 tiny GETs per 30 s to the WAF health route.
// Caveat: the replay covers a socket that died under a read (ECONNRESET and kin), the race
// with a far-end idle close; it cannot tell a request the far end never received from one it
// processed, which is why only GET/HEAD and calls marked `idempotent` are replayed.
// Caveat: the same calls are replayed once on a 502 answer, which is how the VM's tailscale serve
// reports an HTTP/2 GOAWAY racing a POST body (it serves 502 with no body, the WAF never sees
// the call). A 502 from Kong or PostgREST is replayed too, costing one extra read; a second
// 502 is returned as is, so a lasting failure still fails closed.
// Caveat: relies on Node's bundled undici being reachable through the global-dispatcher
// symbol. A Node release that changes that falls back to plain fetch (4 s keep-alive, no cap,
// no replay) with one warning. The agent class is whatever is installed as the global
// dispatcher at startup; a later setGlobalDispatcher does not affect this transport.

import { originOf } from './bridge-perf.mjs';

const GLOBAL_DISPATCHER = Symbol.for('undici.globalDispatcher.1');
// Errors where the socket failed before an answer, as undici and Node name them on `cause.code`.
const SOCKET_FAILURES = new Set(['ECONNRESET', 'EPIPE', 'ECONNREFUSED', 'UND_ERR_SOCKET', 'UND_ERR_CLOSED', 'UND_ERR_CONNECT_TIMEOUT']);
// What the VM's tailscale serve answers when the WAF's HTTP/2 GOAWAY lands on a POST whose body
// it already wrote: it replays a GET itself, never a body (tailscaled, 2026-12-06 12:17:38Z).
const PROXY_GOAWAY_STATUS = 502;

export function bundledAgentClass() {
	// Calling fetch makes Node install its global dispatcher synchronously.
	fetch('data:,').catch(() => {});
	const AgentClass = globalThis[GLOBAL_DISPATCHER]?.constructor;
	return typeof AgentClass === 'function' ? AgentClass : null;
}

function buildAgent(baasUrl, keepAliveMs, connections, resolveAgentClass) {
	if (!baasUrl) throw new Error('no baasUrl');
	const AgentClass = resolveAgentClass();
	if (!AgentClass) throw new Error('bundled undici Agent not found');
	return new AgentClass({ keepAliveTimeout: keepAliveMs, keepAliveMaxTimeout: keepAliveMs, connections });
}

/** A request the far end may see twice: a read, or a call its caller marked idempotent, with a replayable body. */
function isReplayable(init) {
	const method = String(init.method ?? 'GET').toUpperCase();
	const bodyReplays = init.body === undefined || init.body === null || typeof init.body === 'string';
	return bodyReplays && (method === 'GET' || method === 'HEAD' || init.idempotent === true);
}

const socketFailureCode = (error, signal) => (signal?.aborted ? null : SOCKET_FAILURES.has(error?.cause?.code) ? error.cause.code : null);

export function createBaasTransport({
	baasUrl,
	fetchImpl = fetch,
	keepAliveMs = 50_000,
	pingEveryMs = 30_000,
	warmConnections = 10,
	warmAtStart = true,
	pingTimeoutMs = 5_000,
	pingPath = '/waf-health',
	resolveAgentClass = bundledAgentClass,
	setIntervalImpl = setInterval,
	clearIntervalImpl = clearInterval,
	log = (line) => console.warn(line),
} = {}) {
	let agent;
	try {
		agent = buildAgent(baasUrl, keepAliveMs, warmConnections, resolveAgentClass);
	} catch (error) {
		log(`[osionos-bridge] baas keep-alive unavailable: ${error.message}`);
		return { fetch: fetchImpl, close() {} };
	}

	const baasOrigin = originOf(baasUrl);
	let pingFailing = false;

	const pingOnce = async () => {
		// Bounded: a stalled far end would otherwise pin a socket per tick.
		const response = await fetchImpl(`${baasUrl}${pingPath}`, { dispatcher: agent, signal: AbortSignal.timeout(pingTimeoutMs) });
		await response.arrayBuffer();
	};

	// Concurrent, so each GET lands on its own socket.
	const ping = async () => {
		const results = await Promise.allSettled(Array.from({ length: warmConnections }, pingOnce));
		const failure = results.find((result) => result.status === 'rejected');
		if (failure && !pingFailing) log(`[osionos-bridge] baas keep-alive ping failing: ${failure.reason?.message}`);
		if (!failure && pingFailing) log('[osionos-bridge] baas keep-alive ping recovered');
		pingFailing = Boolean(failure);
	};

	// Unconditional: activity is tracked per transport, not per socket, so light
	// traffic would hide a second connection idling past keepAliveMs.
	const timer = setIntervalImpl(() => void ping(), pingEveryMs);
	timer?.unref?.();
	// A freshly started bridge is warm before its first burst, not 30 s later.
	if (warmAtStart) void ping();

	const replayOnce = async (input, init) => {
		const { idempotent, ...wire } = init;
		const replayable = isReplayable(init);
		let response;
		try {
			response = await fetchImpl(input, wire);
		} catch (error) {
			const code = replayable ? socketFailureCode(error, init.signal) : null;
			if (!code) throw error;
			log(`[osionos-bridge] baas read retried after ${code}`);
			return fetchImpl(input, wire);
		}
		if (response.status !== PROXY_GOAWAY_STATUS || !replayable || init.signal?.aborted) return response;
		await response.arrayBuffer().catch(() => {});
		log(`[osionos-bridge] baas read retried after ${PROXY_GOAWAY_STATUS}`);
		return fetchImpl(input, wire);
	};

	return {
		fetch(input, init) {
			if (originOf(input) !== baasOrigin) return fetchImpl(input, init);
			return replayOnce(input, { ...init, dispatcher: agent });
		},
		close() {
			clearIntervalImpl(timer);
			// Closing a never-connected agent resolves; only a second close (UND_ERR_DESTROYED) rejects, and at shutdown there is nothing to recover.
			Promise.resolve(agent.close()).catch(() => {});
		},
	};
}
