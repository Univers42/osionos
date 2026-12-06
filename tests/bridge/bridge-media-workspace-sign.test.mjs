// H3 HC19: a workspace's backgrounds (workspace, messenger, sidebar) are the owner's or an admin's
// uploads, so every member must be able to have them signed; a non-member never can.

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

import { IDS, createPostgrestMock, harnessConfig } from './support/bridge-harness.mjs';
import { createMediaHandler } from '../../scripts/bridge-media.mjs';
import { readMemberWorkspace } from '../../scripts/bridge-media-workspace.mjs';

const WS = IDS.team;
const OWNER = IDS.userA;
const MEMBER = IDS.userB;
const STRANGER = '7a7a7a7a-0000-4000-8000-0000000000ff';
const background = `/api/media/uploads/${OWNER}/${'d'.repeat(64)}.jpg`;
const notBackground = `/api/media/uploads/${OWNER}/${'e'.repeat(64)}.jpg`;
const config = harnessConfig();

function backend() {
	return createPostgrestMock({
		osionos_workspaces: [{ id: WS, owner_id: OWNER, name: 'Team', settings: { backgrounds: { messenger: { kind: 'media', mediaId: background } } } }],
		osionos_workspace_members: [{ workspace_id: WS, user_id: MEMBER, role: 'editor' }],
	});
}

describe('readMemberWorkspace', () => {
	it('hands a member the backgrounds as the row to bind media to', async () => {
		const row = await readMemberWorkspace(MEMBER, WS, config, backend().fetchImpl);
		assert.equal(row.owner_id, OWNER);
		assert.equal(row.workspace_id, WS);
		assert.ok(JSON.stringify(row.content).includes(background));
		assert.equal(row.cover, null);
	});

	it('hands the owner the row and a stranger nothing', async () => {
		assert.equal((await readMemberWorkspace(OWNER, WS, config, backend().fetchImpl)).owner_id, OWNER);
		assert.equal(await readMemberWorkspace(STRANGER, WS, config, backend().fetchImpl), null);
		assert.equal(await readMemberWorkspace(MEMBER, 'not-a-uuid', config, backend().fetchImpl), null);
	});
});

describe('signing a workspace background', () => {
	let caller = MEMBER;
	let server;
	let base;
	before(async () => {
		const saved = process.env.MEDIA_URL_SECRET;
		process.env.MEDIA_URL_SECRET = 'h3-test-media-secret-that-is-long-enough-000';
		const mock = backend();
		const handle = createMediaHandler({
			config,
			verifySession: () => ({ userId: caller }),
			fetchImpl: mock.fetchImpl,
			readWorkspace: (userId, workspaceId, requestConfig) => readMemberWorkspace(userId, workspaceId, requestConfig, mock.fetchImpl),
		});
		if (saved === undefined) delete process.env.MEDIA_URL_SECRET; else process.env.MEDIA_URL_SECRET = saved;
		server = createServer((request, response) => handle(new URL(request.url, 'http://bridge.example'), request, response));
		await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
		base = `http://127.0.0.1:${server.address().port}`;
	});
	after(() => server.close());

	const sign = (body) => fetch(`${base}/api/media/uploads/sign`, {
		method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer x' }, body: JSON.stringify(body),
	}).then((res) => res.json());

	it('signs the owner\'s background for a member, and only the path that is a background', async () => {
		caller = MEMBER;
		const { signed } = await sign({ workspaceId: WS, paths: [background, notBackground] });
		assert.deepEqual(Object.keys(signed), [background]);
	});

	it('signs nothing foreign for a non-member', async () => {
		caller = STRANGER;
		assert.deepEqual((await sign({ workspaceId: WS, paths: [background] })).signed, {});
	});
});
