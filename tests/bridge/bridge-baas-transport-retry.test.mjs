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
