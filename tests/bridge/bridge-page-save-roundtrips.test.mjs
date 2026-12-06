// PC12: a page create under a parent waits on few BaaS round trips in series. Each one is a
// Kong → PostgREST → Postgres hop (~10 ms live), so the serial depth, not the in-process work
// (< 0.5 ms for a 64 KiB page), sets the floor of a create. Five serial reads before the
// insert put a 64 KiB child create at 106 ms live (2026-12-06 control, old bridge).
// The answers themselves are pinned by bridge-page-parent and bridge-pages-from-markdown.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { IDS, createPostgrestMock, harnessConfig, post, send, sessionHeaders, teamWorld, withBridge } from './support/bridge-harness.mjs';
import { withBaasLatency } from './support/baas-latency.mjs';

const config = harnessConfig();
const LARGE = `a${' '.repeat(65400)}x`;

function editorWithParent({ rule = false } = {}) {
	const world = teamWorld({ memberRole: 'editor' });
	const userId = randomUUID();
	const parentPageId = randomUUID();
	world.osionos_workspace_members.push({ workspace_id: IDS.team, user_id: userId, role: 'editor', permissions: ['create', 'read', 'update'] });
	world.osionos_pages.push({ id: parentPageId, workspace_id: IDS.team, owner_id: userId, visibility: 'private', title: 'parent', collaborators: [], properties: [], parent_page_id: null, archived_at: null, content: [] });
	if (rule) world.osionos_share_rules = [{ id: randomUUID(), workspace_id: IDS.team, resource_type: 'page', resource_id: IDS.sharedA, target: { type: 'user', userId: IDS.userB }, target_key: `user:${IDS.userB}:`, permission: 'no_access', explicit: true }];
	return { world, parentPageId, headers: sessionHeaders(config, userId, randomUUID()) };
}

const ROUTES = {
	'/api/pages': (parentPageId) => ({ workspaceId: IDS.team, parentPageId, title: 'big', content: [{ id: randomUUID(), type: 'heading_1', content: LARGE }] }),
	'/api/pages/from-markdown': (parentPageId) => ({ workspaceId: IDS.team, parentPageId, title: 'big', markdown: `# ${LARGE}` }),
};

async function serialDepth(path, options) {
	const { world, parentPageId, headers } = editorWithParent(options);
	const baas = withBaasLatency(createPostgrestMock(world).fetchImpl, { latencyMs: 2 });
	const answer = await withBridge(config, baas.fetchImpl, (base) => send(base, path, headers, post(ROUTES[path](parentPageId))));
	assert.equal(answer.status, 201, answer.text);
	const trail = baas.calls.map((call) => `${call.depth}:${call.method} ${new URL(call.url).pathname}`);
	return { depth: baas.depth(), trail };
}

describe('a 64 KiB page created under a parent (PC12)', () => {
	for (const path of Object.keys(ROUTES)) {
		it(`${path}: every access read runs in one round, then the insert`, async () => {
			const { depth, trail } = await serialDepth(path);
			assert.equal(depth, 2, trail.join(' | '));
			assert.match(trail.at(-1), /^2:POST .*osionos_pages$/);
		});

		it(`${path}: a workspace with a share rule adds only its parent-map read`, async () => {
			const { depth, trail } = await serialDepth(path, { rule: true });
			assert.equal(depth, 3, trail.join(' | '));
		});
	}
});
