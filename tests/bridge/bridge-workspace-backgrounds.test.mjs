// H3: the workspace's backgrounds (workspace default, messenger, sidebar) ride on the settings
// route: the owner or an admin writes them, every member reads them, the server validates (HC18).

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { IDS, createPostgrestMock, harnessConfig, patch, send, sessionHeaders, withBridge } from './support/bridge-harness.mjs';

const config = harnessConfig();
const WS = IDS.team;
const MEMBER = IDS.userB;
const asOwner = sessionHeaders(config, IDS.userA, IDS.homeA);
const asMember = sessionHeaders(config, MEMBER, IDS.homeB, [WS]);
const path = `/api/workspaces/${WS}/settings`;
const BLUE = { kind: 'solid', token: 'blue' };
const WIGGLE = { kind: 'pattern', id: 'hero-wiggle', fg: 'gray', opacity: 0.12 };

function backend(settings = {}) {
	return createPostgrestMock({
		osionos_workspaces: [{ id: WS, owner_id: IDS.userA, name: 'Team', slug: 'team', visibility: 'confidential', settings, updated_at: '2026-10-01T00:00:00.000Z' }],
		osionos_workspace_members: [{ workspace_id: WS, user_id: MEMBER, role: 'editor', permissions: ['read'] }],
	});
}

describe('workspace backgrounds', () => {
	it('the owner sets one scope; the others stay; the value is persisted as sent', async () => {
		const mock = backend({ backgrounds: { sidebar: WIGGLE } });
		const result = await withBridge(config, mock.fetchImpl, (base) => send(base, path, asOwner, patch({ backgrounds: { workspace: BLUE } })));
		assert.equal(result.status, 200, result.text);
		assert.deepEqual(result.body.backgrounds, { workspace: BLUE, sidebar: WIGGLE });
		assert.deepEqual(mock.rows('osionos_workspaces')[0].settings.backgrounds, { workspace: BLUE, sidebar: WIGGLE });
	});

	it('null clears one scope, backgrounds: null clears them all', async () => {
		const mock = backend({ backgrounds: { workspace: BLUE, sidebar: WIGGLE } });
		const one = await withBridge(config, mock.fetchImpl, (base) => send(base, path, asOwner, patch({ backgrounds: { sidebar: null } })));
		assert.deepEqual(one.body.backgrounds, { workspace: BLUE });
		const all = await withBridge(config, mock.fetchImpl, (base) => send(base, path, asOwner, patch({ backgrounds: null })));
		assert.deepEqual(all.body.backgrounds, {});
		assert.equal(Object.hasOwn(mock.rows('osionos_workspaces')[0].settings, 'backgrounds'), false);
	});

	it('an invalid value is refused with 422 and nothing is written', async () => {
		const mock = backend();
		for (const backgrounds of [{ workspace: { kind: 'image', url: 'https://evil.example/x.png' } }, { page: BLUE }, 'url(x)']) {
			const result = await withBridge(config, mock.fetchImpl, (base) => send(base, path, asOwner, patch({ backgrounds })));
			assert.equal(result.status, 422, result.text);
		}
		assert.deepEqual(mock.rows('osionos_workspaces')[0].settings, {});
	});

	it('a member reads them and cannot write them', async () => {
		const mock = backend({ backgrounds: { workspace: BLUE } });
		const read = await withBridge(config, mock.fetchImpl, (base) => send(base, path, asMember));
		assert.deepEqual(read.body.backgrounds, { workspace: BLUE });
		const write = await withBridge(config, mock.fetchImpl, (base) => send(base, path, asMember, patch({ backgrounds: { workspace: WIGGLE } })));
		assert.equal(write.status, 403, write.text);
	});

	it('a stored value outside the union is not served', async () => {
		const mock = backend({ backgrounds: { workspace: { kind: 'solid', token: 'red;x' }, sidebar: WIGGLE, page: BLUE } });
		const read = await withBridge(config, mock.fetchImpl, (base) => send(base, path, asOwner));
		assert.deepEqual(read.body.backgrounds, { sidebar: WIGGLE });
	});
});
