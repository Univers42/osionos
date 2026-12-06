// PC12 large-page save: POST /api/pages and POST /api/pages/from-markdown with a 64 KiB page
// under a parent, through the real bridge server, against the PostgREST mock with a fixed
// latency per BaaS call (the Kong → PostgREST → Postgres round trip the mock does not have).
// Prints the in-process phases (parse, validate, convert, serialize), the BaaS calls and their
// serial depth, then p50/p95 of single and 5-parallel requests; exits 1 over budget.
//
//   node tests/bridge/bench/page-save.bench.mjs            # 10 ms per BaaS call, 40 samples
//   BENCH_BAAS_LATENCY_MS=0 BENCH_SAMPLES=60 node tests/bridge/bench/page-save.bench.mjs
//
// Caveat: the latency is one constant per call, not a model of Kong: it ignores body size and
// database time (the INSERT with its triggers measured 7–9 ms on a copy of the live schema), so
// absolute numbers are a floor. What it measures faithfully is how many round trips a request
// waits on in series, and the in-process cost. 10 ms matches the live control: a create with no
// parent and no content (2 serial calls) answered in 21 ms.

import { performance } from 'node:perf_hooks';
import { randomUUID } from 'node:crypto';
import { IDS, createPostgrestMock, harnessConfig, post, send, sessionHeaders, teamWorld, withBridge } from '../support/bridge-harness.mjs';
import { withBaasLatency } from '../support/baas-latency.mjs';
import { markdownImportBlocks } from '../../../scripts/bridge-markdown-engine.mjs';
import { validatedPageContent } from '../../../scripts/bridge-content-validation.mjs';

const LATENCY_MS = Number(process.env.BENCH_BAAS_LATENCY_MS ?? 10);
const SAMPLES = Math.max(30, Number(process.env.BENCH_SAMPLES ?? 40));
const MARKDOWN = `# a${' '.repeat(65476 - 4)}x`;
const CONTENT = [{ id: randomUUID(), type: 'heading_1', content: `a${' '.repeat(65400)}x` }];
// p95 budgets in ms: serial depth (2 — the access reads, then the insert) × latency + 15 ms of
// in-process work. Before the PC12 fix the depth was 5 (p95 57 ms at 10 ms/call).
const BUDGET_MS = { create: Number(process.env.BENCH_BUDGET_CREATE_MS ?? 2 * LATENCY_MS + 15), markdown: Number(process.env.BENCH_BUDGET_MD_MS ?? 2 * LATENCY_MS + 15) };

const config = harnessConfig();
const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
const ms = (value) => value.toFixed(2);

function timed(run, samples = SAMPLES) {
	const times = [];
	for (let index = 0; index < samples; index += 1) {
		const started = performance.now();
		run();
		times.push(performance.now() - started);
	}
	return times.sort((a, b) => a - b);
}

/** A fresh editor of the team (the from-markdown bucket is per user) and the world they live in. */
function freshEditor(world) {
	const userId = randomUUID();
	world.osionos_workspace_members.push({ workspace_id: IDS.team, user_id: userId, role: 'editor', permissions: ['create', 'read', 'update'] });
	world.osionos_pages.push({ id: randomUUID(), workspace_id: IDS.team, owner_id: userId, visibility: 'private', title: 'parent', collaborators: [], properties: [], parent_page_id: null, archived_at: null, content: [] });
	return { headers: sessionHeaders(config, userId, randomUUID()), parentPageId: world.osionos_pages.at(-1).id };
}

const ROUTES = {
	create: (parentPageId) => ['/api/pages', { workspaceId: IDS.team, parentPageId, title: 'bench', content: CONTENT }],
	markdown: (parentPageId) => ['/api/pages/from-markdown', { workspaceId: IDS.team, parentPageId, title: 'bench', markdown: MARKDOWN }],
};

async function requestTimes(route, parallel) {
	const times = [];
	let shape = null;
	for (let sample = 0; sample < SAMPLES; sample += 1) {
		const world = teamWorld({ memberRole: 'editor' });
		const callers = Array.from({ length: parallel }, () => freshEditor(world));
		const baas = withBaasLatency(createPostgrestMock(world).fetchImpl, { latencyMs: LATENCY_MS });
		await withBridge(config, baas.fetchImpl, async (base) => {
			const answers = await Promise.all(callers.map(async ({ headers, parentPageId }) => {
				const [path, body] = ROUTES[route](parentPageId);
				const started = performance.now();
				const answer = await send(base, path, headers, post(body));
				if (answer.status !== 201) throw new Error(`${route}: ${answer.status} ${answer.text.slice(0, 200)}`);
				return performance.now() - started;
			}));
			times.push(Math.max(...answers));
		});
		shape ??= { calls: baas.calls.length / parallel, depth: baas.depth(), trail: baas.calls.map((call) => `${call.depth}:${call.method} ${new URL(call.url).pathname.replace('/rest/v1/', '')}`) };
	}
	return { sorted: times.sort((a, b) => a - b), shape };
}

function phases() {
	const createBody = JSON.stringify(ROUTES.create(IDS.pageB)[1]);
	const markdownBody = JSON.stringify(ROUTES.markdown(IDS.pageB)[1]);
	const blocks = markdownImportBlocks(MARKDOWN);
	const rows = {
		'parse create body': timed(() => JSON.parse(createBody)),
		'parse markdown body': timed(() => JSON.parse(markdownBody)),
		'convert markdown': timed(() => markdownImportBlocks(MARKDOWN)),
		'validate content': timed(() => validatedPageContent(CONTENT)),
		'serialize row': timed(() => JSON.stringify({ content: CONTENT })),
	};
	console.log(`phase (in-process, ${SAMPLES} samples)  p50 ms  p95 ms`);
	for (const [name, sorted] of Object.entries(rows)) console.log(`  ${name.padEnd(30)} ${ms(quantile(sorted, 0.5)).padStart(6)}  ${ms(quantile(sorted, 0.95)).padStart(6)}`);
	console.log(`  (markdown converts to ${blocks.length} block(s))`);
}

async function main() {
	phases();
	console.log(`\nrequests: BaaS latency ${LATENCY_MS} ms/call, ${SAMPLES} samples, node ${process.version}`);
	let failed = false;
	for (const route of ['create', 'markdown']) {
		const single = await requestTimes(route, 1);
		const five = await requestTimes(route, 5);
		const over = quantile(single.sorted, 0.95) > BUDGET_MS[route];
		failed ||= over;
		console.log(`  ${route.padEnd(8)} calls=${single.shape.calls} serial=${single.shape.depth}  single p50 ${ms(quantile(single.sorted, 0.5))} p95 ${ms(quantile(single.sorted, 0.95))}  parallel5-worst p50 ${ms(quantile(five.sorted, 0.5))} p95 ${ms(quantile(five.sorted, 0.95))}  budget p95<=${BUDGET_MS[route]}${over ? '  OVER' : ''}`);
		console.log(`           ${single.shape.trail.join(' | ')}`);
	}
	process.exitCode = failed ? 1 : 0;
}

await main();
