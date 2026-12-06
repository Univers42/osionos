// The BaaS transport under bursts and far-end closes: the pool is capped at the warm count
// and warmed at start, so a burst queues on warm sockets instead of opening a connection per
// call; a read that hits a dead keep-alive socket is replayed once, an insert never is.
// Live 2026-12-06 a membership check (a POST to the workspace RPC) answered 503 in 48 ms with
// no upstream log: a connection-level failure the bridge turned into "could not be verified".

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBaasTransport } from '../../scripts/bridge-baas-transport.mjs';
import { IDS, createPostgrestMock, harnessConfig, patch, send, sessionHeaders, teamWorld, withBridge } from './support/bridge-harness.mjs';
import { startBaasSocketStub } from './support/baas-socket-stub.mjs';

const BAAS = 'http://baas.test:8000';

class FakeAgent {
	constructor(options) { this.options = options; }
	async close() {}
}

const socketError = (code) => Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error(code), { code }) });

/** A transport over a scripted fetch: `failures` errors are thrown first, then 200s. */
function scripted(failures, overrides = {}) {
	const calls = [];
	const logs = [];
	const fetchImpl = async (input, init) => {
		calls.push({ input, init });
		if (String(input).endsWith('/waf-health')) return new Response('ok');
		const failure = failures.shift();
		if (failure) throw failure;
		return new Response('[]');
	};
	const transport = createBaasTransport({ baasUrl: BAAS, fetchImpl, resolveAgentClass: () => FakeAgent, log: (line) => logs.push(line), warmAtStart: false, ...overrides });
	const reads = () => calls.filter((call) => !String(call.input).endsWith('/waf-health'));
	return { calls, reads, logs, transport };
}

test('the pool is capped at the warm count, 10 by default', () => {
	const { calls, transport } = scripted([], { warmAtStart: true });
	assert.equal(calls.length, 10);
	assert.deepEqual(calls[0].init.dispatcher.options, { keepAliveTimeout: 50_000, keepAliveMaxTimeout: 50_000, connections: 10 });
	for (const call of calls) assert.equal(call.input, `${BAAS}/waf-health`);
	transport.close();
});

test('a GET that hits a reset socket is replayed once and logged by code only', async () => {
	const { reads, logs, transport } = scripted([socketError('ECONNRESET')]);
	const response = await transport.fetch(`${BAAS}/rest/v1/x`, { method: 'GET' });
	assert.equal(response.status, 200);
	assert.equal(reads().length, 2);
	assert.deepEqual(logs, ['[osionos-bridge] baas read retried after ECONNRESET']);
	transport.close();
});

test('a POST marked idempotent is replayed once, without the marker on the wire', async () => {
	const { reads, transport } = scripted([socketError('UND_ERR_SOCKET')]);
	const response = await transport.fetch(`${BAAS}/rest/v1/rpc/f`, { method: 'POST', body: '{}', idempotent: true });
	assert.equal(response.status, 200);
	assert.equal(reads().length, 2);
	for (const call of reads()) {
		assert.equal('idempotent' in call.init, false);
		assert.equal(call.init.body, '{}');
	}
	transport.close();
});

test('an insert, a second failure, an abort and a non-socket error are never replayed', async () => {
	const cases = [
		[{ method: 'POST', body: '{}' }, socketError('ECONNRESET')],
		[{ method: 'GET', signal: AbortSignal.abort() }, socketError('ECONNRESET')],
		[{ method: 'GET' }, new TypeError('fetch failed')],
		[{ method: 'GET' }, socketError('UND_ERR_HEADERS_TIMEOUT')],
	];
	for (const [init, failure] of cases) {
		const { reads, transport } = scripted([failure]);
		await assert.rejects(transport.fetch(`${BAAS}/rest/v1/x`, init), (error) => error === failure);
		assert.equal(reads().length, 1, `${init.method} ${failure.cause?.code}`);
		transport.close();
	}
	const { reads, transport } = scripted([socketError('ECONNRESET'), socketError('EPIPE')]);
	await assert.rejects(transport.fetch(`${BAAS}/rest/v1/x`, {}), (error) => error.cause.code === 'EPIPE');
	assert.equal(reads().length, 2);
	transport.close();
});

test('regression: a far end closing keep-alive sockets under requests fails no read and writes an insert once', async () => {
	const world = teamWorld();
	const stub = await startBaasSocketStub(createPostgrestMock(world).fetchImpl, { baseUrl: 'http://baas.local', dropReuse: (reuse) => reuse % 2 === 0 });
	const transport = createBaasTransport({ baasUrl: stub.url, warmAtStart: false, log: () => {} });
	try {
		for (let round = 0; round < 4; round += 1) {
			const read = await transport.fetch(`${stub.url}/rest/v1/osionos_workspaces?select=id`, { method: 'GET' });
			assert.equal(read.status, 200);
			await read.text();
			const rpc = await transport.fetch(`${stub.url}/rest/v1/rpc/osionos_bridge_list_workspaces`, { method: 'POST', body: '{}', idempotent: true });
			assert.equal(rpc.status, 200);
			await rpc.text();
		}
		assert.ok(stub.stats.dropped > 0, 'the stub closed sockets under the reads');
		// Undici frees a socket a tick after the body resolves; wait so the insert reuses one.
		await new Promise((done) => setTimeout(done, 20));
		stub.dropReuse = () => true;
		const before = stub.stats.methods.length;
		const insert = transport.fetch(`${stub.url}/rest/v1/osionos_pages`, { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } });
		await assert.rejects(insert);
		assert.equal(stub.stats.methods.length - before, 1, 'the insert was written once');
	} finally {
		transport.close();
		await stub.close();
	}
});

test('the membership check marks its RPC replayable', async () => {
	const config = harnessConfig();
	const mock = createPostgrestMock(teamWorld(), { realWorkspaceRpc: true });
	const rpcInits = [];
	const fetchImpl = (input, init) => {
		if (String(input).includes('rpc/osionos_bridge_list_workspaces')) rpcInits.push(init);
		return mock.fetchImpl(input, init);
	};
	const asB = sessionHeaders(config, IDS.userB, IDS.homeB, [IDS.team]);
	await withBridge(config, fetchImpl, (base) => send(base, `/api/pages/${IDS.sharedA}`, asB, patch({ title: 'B' })));
	assert.ok(rpcInits.length > 0);
	for (const init of rpcInits) assert.equal(init.idempotent, true);
});

// Live 2026-12-06 12:17:38Z (h245 attempt 4): the VM's tailscaled logged "http: proxy error:
// http2: Transport: cannot retry err [... graceful shutdown GOAWAY] after Request.Body was
// written" and answered the membership RPC 502 with an empty body; the WAF never saw it.
// tailscale serve replays a GET itself but not a POST with a body.
const proxy502 = () => new Response(null, { status: 502 });

/** A stub over the team world whose first `failures` membership RPCs are the proxy's 502. */
async function rpcFailingStub(failures) {
	const mock = createPostgrestMock(teamWorld({ memberRole: 'editor' }), { realWorkspaceRpc: true });
	let left = failures;
	const handler = (url, init) => {
		if (url.includes('rpc/osionos_bridge_list_workspaces') && left > 0) {
			left -= 1;
			return proxy502();
		}
		return mock.fetchImpl(url, init);
	};
	return startBaasSocketStub(handler, { baseUrl: 'http://baas.local' });
}

test('a replayable call answered 502 by the proxy is replayed once; an insert never is', async () => {
	const scripted502 = (answers) => {
		const calls = [];
		const logs = [];
		const fetchImpl = async (input, init) => {
			calls.push(init);
			return answers.shift() ?? new Response('[]');
		};
		const transport = createBaasTransport({ baasUrl: BAAS, fetchImpl, resolveAgentClass: () => FakeAgent, log: (line) => logs.push(line), warmAtStart: false });
		return { calls, logs, transport };
	};
	const rpc = scripted502([proxy502()]);
	const answered = await rpc.transport.fetch(`${BAAS}/rest/v1/rpc/f`, { method: 'POST', body: '{}', idempotent: true });
	assert.equal(answered.status, 200);
	assert.equal(rpc.calls.length, 2);
	assert.deepEqual(rpc.logs, ['[osionos-bridge] baas read retried after 502']);
	rpc.transport.close();

	const insert = scripted502([proxy502()]);
	assert.equal((await insert.transport.fetch(`${BAAS}/rest/v1/osionos_pages`, { method: 'POST', body: '{}' })).status, 502);
	assert.equal(insert.calls.length, 1);
	insert.transport.close();

	const twice = scripted502([proxy502(), proxy502()]);
	assert.equal((await twice.transport.fetch(`${BAAS}/rest/v1/x`, { method: 'GET' })).status, 502);
	assert.equal(twice.calls.length, 2);
	twice.transport.close();
});

test('regression: a page create whose membership RPC meets one proxy 502 is created, not answered 503', async () => {
	const stub = await rpcFailingStub(1);
	const config = harnessConfig({ env: { OSIONOS_BAAS_URL: stub.url } });
	const transport = createBaasTransport({ baasUrl: stub.url, warmAtStart: false, log: () => {} });
	try {
		const asB = sessionHeaders(config, IDS.userB, IDS.homeB, [IDS.team]);
		const created = await withBridge(config, transport.fetch, (base) => send(base, '/api/pages', asB, { method: 'POST', body: JSON.stringify({ workspaceId: IDS.team, title: 'Root', parentPageId: null }) }));
		assert.equal(created.status, 201, created.text);
	} finally {
		transport.close();
		await stub.close();
	}
});

test('fail closed: a membership RPC the proxy keeps answering 502 is still a 503', async () => {
	const stub = await rpcFailingStub(Infinity);
	const config = harnessConfig({ env: { OSIONOS_BAAS_URL: stub.url } });
	const transport = createBaasTransport({ baasUrl: stub.url, warmAtStart: false, log: () => {} });
	try {
		const asB = sessionHeaders(config, IDS.userB, IDS.homeB, [IDS.team]);
		const logged = [];
		const consoleError = console.error;
		console.error = (line) => logged.push(String(line));
		let created;
		try {
			created = await withBridge(config, transport.fetch, (base) => send(base, '/api/pages', asB, { method: 'POST', body: JSON.stringify({ workspaceId: IDS.team, title: 'Root', parentPageId: null }) }));
		} finally {
			console.error = consoleError;
		}
		assert.equal(created.status, 503, created.text);
		// F-503: the cause is logged by name, code and status, never with the token.
		const causes = logged.filter((line) => line.includes('membership cause'));
		assert.deepEqual(causes, ['bridge: 503 answer: membership cause site=session-member name=Error code=- inner=- status=502 upstream=502 message=BaaS request failed with 502: ']);
		assert.ok(!logged.join('\n').includes(asB.authorization.slice(7, 40)));
	} finally {
		transport.close();
		await stub.close();
	}
});
