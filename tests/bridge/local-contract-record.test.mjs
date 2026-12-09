// The answer shapes of the bridge routes the files-only Local edition also serves (groot ADR
// 0092 F11). The real bridge answers here over a mocked PostgREST; the shape of each answer
// (its keys and their JSON types, not its values) is held equal to fixtures/local-contract.json,
// which the desktop shell's own test replays against its local API
// (apps/osionos-electron/test/local-contract.test.js). A bridge change that moves a shape fails
// here first; re-record with RECORD_LOCAL_CONTRACT=1 and the desktop test then says whether the
// local API still answers it.
// Caveat: a shape, not a value: two answers with the same keys and types but different
// meanings pass. The auth routes (handoff, refresh) are not recorded: their tokens differ per
// edition by design and their shapes are held by the desktop's session tests.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { shapeOf } from './support/json-shape.mjs';
import { IDS, createPostgrestMock, harnessConfig, post, patch, send, sessionHeaders, teamWorld, withBridge } from './support/bridge-harness.mjs';

const FIXTURE = new URL('./fixtures/local-contract.json', import.meta.url);

const TODO_ROWS = [
	{ owner_id: IDS.userA, page_id: IDS.privateA, block_id: 't1', workspace_id: IDS.team, content: 'buy bread', checked: false, due_at: '2026-12-10T00:00:00.000Z', updated_at: '2026-10-01T00:00:00.000Z' },
	{ owner_id: IDS.userA, page_id: IDS.privateA, block_id: 't2', workspace_id: IDS.team, content: 'call the bank', checked: false, due_at: null, updated_at: '2026-10-01T00:00:00.000Z' },
];

/** The requests both sides answer: one owner, one workspace, one page they own. */
export const CONTRACT_REQUESTS = [
	['GET /api/capabilities'],
	['GET /api/workspaces'],
	['GET /api/favorites'],
	['GET /api/chat/unread'],
	['GET /api/pages/all?workspaceId={workspaceId}'],
	['GET /api/pages/search?workspaceId={workspaceId}&q=plan'],
	['GET /api/pages/{pageId}'],
	['POST /api/pages', { workspaceId: '{workspaceId}', title: 'Recorded', content: [{ id: 'r1', type: 'paragraph', content: 'recorded' }] }],
	['PATCH /api/pages/{pageId}', { title: 'A private plan, renamed' }],
	['GET /api/tasks?due=all'],
	['GET /api/account/self-data/my-pages'],
	['GET /api/account/self-data/my-tasks'],
	['GET /api/account/self-data/my-workspaces'],
	['GET /api/account/self-data/my-connections'],
];

const fill = (text, ids) => text.replace(/\{(\w+)\}/g, (_, key) => ids[key]);

async function recordShapes() {
	const config = harnessConfig();
	const asA = sessionHeaders(config, IDS.userA, IDS.homeA, [IDS.team]);
	const mock = createPostgrestMock({ ...teamWorld(), osionos_tasks: TODO_ROWS });
	const ids = { workspaceId: IDS.team, pageId: IDS.privateA };
	const shapes = {};
	await withBridge(config, mock.fetchImpl, async (base) => {
		for (const [request, body] of CONTRACT_REQUESTS) {
			const [method, path] = request.split(' ');
			const init = body === undefined ? {} : (method === 'POST' ? post : patch)(JSON.parse(fill(JSON.stringify(body), ids)));
			const answer = await send(base, fill(path, ids), asA, { method, ...init });
			shapes[request] = { status: answer.status, body: shapeOf(answer.body) };
		}
	});
	return shapes;
}

describe('the bridge answers the Local edition contract (F11)', () => {
	it('keeps the recorded answer shapes', async () => {
		const shapes = await recordShapes();
		for (const [request, { status }] of Object.entries(shapes)) assert.ok(status < 300, `${request} answered ${status}`);
		const recorded = { requests: CONTRACT_REQUESTS, shapes };
		if (process.env.RECORD_LOCAL_CONTRACT === '1') writeFileSync(FIXTURE, `${JSON.stringify(recorded, null, '\t')}\n`);
		assert.deepEqual(recorded, JSON.parse(readFileSync(FIXTURE, 'utf8')), 'bridge answers moved: re-record with RECORD_LOCAL_CONTRACT=1, then run the desktop replay');
	});
});
