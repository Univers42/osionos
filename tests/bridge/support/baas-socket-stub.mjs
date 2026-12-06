// A real TCP BaaS for transport tests and the burst bench: an HTTP server that answers each
// request with a fetch-shaped handler (createPostgrestMock(...).fetchImpl fits), and charges
// what a mock fetch cannot: a cost per NEW connection and a cost per request.
// Live, the bridge reaches Kong through the grobase link (socat, one TLS session per TCP
// connection, accept backlog 5); a burst wider than the warm sockets opens new connections and
// some wait a 1 s SYN retransmit (measured 2026-12-06: 8 of 20 simultaneous connects at
// 1005 ms, 0 of 10). `connectMs` stands in for that cost.
// Caveat: the connect cost is a fixed delay added to the first request on a socket (Node's
// HTTP parser reads the socket handle directly, so pausing the socket does not delay it), not
// a model of TCP: it is paid by every new socket, where live only the overflow past the backlog
// pays it, so the stub overstates a moderate burst and understates nothing.

import http from 'node:http';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function readBody(request) {
	const chunks = [];
	for await (const chunk of request) chunks.push(chunk);
	return chunks.length ? Buffer.concat(chunks).toString('utf8') : undefined;
}

/**
 * @param {(url: string, init: object) => Promise<Response>} handler answers one request
 * @param {{ baseUrl?: string, connectMs?: number, latencyMs?: number,
 *   dropAfterRequests?: number }} options `baseUrl` is the origin the handler expects; with
 *   `dropAfterRequests` = n, a socket that already answered n requests is destroyed on the
 *   next one, unanswered: the far end closing an idle keep-alive socket as a request lands.
 */
export async function startBaasSocketStub(handler, { baseUrl = 'http://baas.test:8000', connectMs = 0, latencyMs = 0, dropAfterRequests = 0 } = {}) {
	const stats = { connections: 0, requests: 0, dropped: 0, methods: [] };
	const served = new WeakMap();
	const server = http.createServer(async (request, response) => {
		const socket = request.socket;
		const count = served.get(socket) ?? 0;
		stats.methods.push(request.method);
		if (dropAfterRequests > 0 && count >= dropAfterRequests) {
			stats.dropped += 1;
			socket.destroy();
			return;
		}
		served.set(socket, count + 1);
		stats.requests += 1;
		const body = await readBody(request);
		await sleep((count === 0 ? connectMs : 0) + latencyMs);
		// The PostgREST mock reads `Prefer` as the bridge spells it; Node lower-cases header names.
		const headers = { ...request.headers, Prefer: request.headers.prefer };
		const answer = await handler(`${baseUrl}${request.url}`, { method: request.method, headers, body });
		const text = await answer.text();
		response.writeHead(answer.status, { 'content-type': answer.headers.get('content-type') ?? 'application/json' });
		response.end(text);
	});
	server.keepAliveTimeout = 120_000;
	server.on('connection', () => { stats.connections += 1; });
	await new Promise((done) => server.listen(0, '127.0.0.1', done));
	return {
		url: `http://127.0.0.1:${server.address().port}`,
		stats,
		close: () => new Promise((done) => {
			server.closeAllConnections();
			server.close(done);
		}),
	};
}
