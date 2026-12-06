// Parallel-burst latency through the REAL BaaS transport (undici keep-alive agent, warm-up
// ping) against a TCP stub that charges a cost per new connection: what 5 and 10 parallel
// page creates / from-markdown imports cost when the burst is wider than the warm sockets.
// Each burst gets a fresh bridge, warmed by its own ping, then fires `parallel` requests at
// once; the row is the burst's slowest answer, worst and p95 over BENCH_BURSTS bursts, plus
// the non-201 answers (a 503 is a failed BaaS call) and the new connections the stub saw.
//
//   node tests/bridge/bench/baas-burst.bench.mjs        # 300 ms per new connection, 10 ms per call, 20 bursts
//   BENCH_CONNECT_MS=1000 BENCH_BURSTS=40 node tests/bridge/bench/baas-burst.bench.mjs
//
// Caveat: the stub charges every new connection (live, only those past the grobase link's
// accept backlog wait the 1 s SYN retransmit), so absolute numbers overstate a live burst;
// what it measures faithfully is how many new connections a burst opens in series.

import { performance } from 'node:perf_hooks';
import { randomUUID } from 'node:crypto';
import { IDS, createPostgrestMock, harnessConfig, post, send, sessionHeaders, teamWorld, withBridge } from '../support/bridge-harness.mjs';
import { startBaasSocketStub } from '../support/baas-socket-stub.mjs';
import { createBaasTransport } from '../../../scripts/bridge-baas-transport.mjs';

const CONNECT_MS = Number(process.env.BENCH_CONNECT_MS ?? 300);
const LATENCY_MS = Number(process.env.BENCH_BAAS_LATENCY_MS ?? 10);
const BURSTS = Math.max(5, Number(process.env.BENCH_BURSTS ?? 20));
const PING_EVERY_MS = 250;
const WARM_WAIT_MS = PING_EVERY_MS + CONNECT_MS + 400;
const MARKDOWN = `# a${' '.repeat(65476 - 4)}x`;
const CONTENT = [{ id: randomUUID(), type: 'heading_1', content: `a${' '.repeat(65400)}x` }];
const ROUTES = {
	create: (parentPageId) => ['/api/pages', { workspaceId: IDS.team, parentPageId, title: 'bench', content: CONTENT }],
	markdown: (parentPageId) => ['/api/pages/from-markdown', { workspaceId: IDS.team, parentPageId, title: 'bench', markdown: MARKDOWN }],
};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

function freshEditor(world) {
	const userId = randomUUID();
	world.osionos_workspace_members.push({ workspace_id: IDS.team, user_id: userId, role: 'editor', permissions: ['create', 'read', 'update'] });
	world.osionos_pages.push({ id: randomUUID(), workspace_id: IDS.team, owner_id: userId, visibility: 'private', title: 'parent', collaborators: [], properties: [], parent_page_id: null, archived_at: null, content: [] });
	return { userId, parentPageId: world.osionos_pages.at(-1).id };
}

async function oneBurst(route, parallel) {
	const world = teamWorld({ memberRole: 'editor' });
	// Seeded before the mock exists: it copies the world when built.
	const callers = Array.from({ length: parallel }, () => freshEditor(world));
	const stub = await startBaasSocketStub(createPostgrestMock(world).fetchImpl, { baseUrl: 'http://baas.local', connectMs: CONNECT_MS, latencyMs: LATENCY_MS });
	const config = harnessConfig({ env: { OSIONOS_BAAS_URL: stub.url } });
	const createTransport = (options) => createBaasTransport({ ...options, pingEveryMs: PING_EVERY_MS, log: () => {} });
	try {
		return await withBridge(config, undefined, async (base) => {
			await sleep(WARM_WAIT_MS);
			const warm = stub.stats.connections;
			const answers = await Promise.all(callers.map(async ({ userId, parentPageId }) => {
				const headers = sessionHeaders(config, userId, randomUUID());
				const [path, body] = ROUTES[route](parentPageId);
				const started = performance.now();
				const answer = await send(base, path, headers, post(body));
				return { ms: performance.now() - started, failed: answer.status !== 201 };
			}));
			return { worst: Math.max(...answers.map((a) => a.ms)), failed: answers.filter((a) => a.failed).length, newConnections: stub.stats.connections - warm };
		}, { createTransport });
	} finally {
		await stub.close();
	}
}

async function main() {
	process.env.OSIONOS_BAAS_KEEPALIVE = '1';
	console.log(`burst: ${CONNECT_MS} ms per new connection, ${LATENCY_MS} ms per call, ${BURSTS} bursts, node ${process.version}`);
	console.log('route     parallel  worst ms  p95 ms  p50 ms  non-201  new conns/burst (max)');
	for (const route of Object.keys(ROUTES)) {
		for (const parallel of [5, 10]) {
			const bursts = [];
			for (let index = 0; index < BURSTS; index += 1) bursts.push(await oneBurst(route, parallel));
			const sorted = bursts.map((b) => b.worst).sort((a, b) => a - b);
			const failed = bursts.reduce((sum, b) => sum + b.failed, 0);
			const conns = Math.max(...bursts.map((b) => b.newConnections));
			console.log(`${route.padEnd(9)} ${String(parallel).padStart(8)}  ${sorted.at(-1).toFixed(0).padStart(8)}  ${quantile(sorted, 0.95).toFixed(0).padStart(6)}  ${quantile(sorted, 0.5).toFixed(0).padStart(6)}  ${String(failed).padStart(7)}  ${String(conns).padStart(5)}`);
		}
	}
}

await main();
