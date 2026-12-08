// Custom Link apps (groot ADR 0087 U1): the bridge validates the address on create and on
// every write path (P3, RL23), keeps the app private (RL22: publishing disabled), and never
// lets a request turn an app custom or point a shared one elsewhere without reverting it.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { accessTicketWorkspace, ticketIsCurrent } from '../../scripts/bridge-access-generation.mjs';
import { MARKETPLACE_WORKSPACE_ID } from '../../scripts/bridge-page-read.mjs';
import { IDS, createPostgrestMock, harnessConfig, patch, post, send, sessionHeaders, teamWorld, withBridge } from './support/bridge-harness.mjs';

const config = harnessConfig();
const asA = sessionHeaders(config, IDS.userA, IDS.homeA);
const MARKET = '5a4b1c2d-1111-4111-8111-000000000001';
const MARKET_DB = '5a4b1c2d-2222-4222-8222-000000000002';
const CUSTOM = 'a6a6a6a6-1111-4111-8111-a6a6a6a6a6a6';
const SHARED = 'a7a7a7a7-1111-4111-8111-a7a7a7a7a7a7';
const PLAIN = 'a5a5a5a5-1111-4111-8111-a5a5a5a5a5a5';

const prop = (key, value) => ({ key, label: key, type: 'text', value });
const valueOf = (row, key) => row.properties.find((p) => p.key === key)?.value;
const customProps = (url) => [prop('custom', true), prop('launchKind', 'external'), prop('launchUrl', url)];

function appRow(id, visibility, properties) {
	return {
		id, workspace_id: MARKET, owner_id: IDS.userA, visibility, parent_page_id: MARKET_DB, database_id: MARKET_DB,
		title: 'app', surface: 'app', collaborators: visibility === 'shared' ? [{ userId: IDS.userB, role: 'viewer' }] : [],
		properties, content: [], archived_at: null, created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-01T00:00:00.000Z',
	};
}

function world() {
	const seed = teamWorld({ memberRole: 'editor' });
	seed.osionos_pages.push(
		appRow(CUSTOM, 'private', customProps('https://a.example/')),
		appRow(SHARED, 'shared', customProps('https://a.example/')),
		appRow(PLAIN, 'private', [prop('launchKind', 'embed')]),
	);
	return seed;
}

const appsOf = (mock) => mock.rows('osionos_pages').filter((row) => row.surface === 'app');

describe('custom app create', () => {
	it('creates a private Link app with the normalised address', async () => {
		const mock = createPostgrestMock(world());
		await withBridge(config, mock.fetchImpl, async (base) => {
			const created = await send(base, '/api/marketplace/apps', asA, post({ title: 'Router', custom: true, launchUrl: '192.168.1.1:8443' }));
			assert.equal(created.status, 201, created.text);
			const row = mock.page(created.body._id);
			assert.equal(row.visibility, 'private');
			assert.equal(valueOf(row, 'custom'), true);
			assert.equal(valueOf(row, 'launchKind'), 'external');
			assert.equal(valueOf(row, 'launchUrl'), 'https://192.168.1.1:8443/');
		});
	});

	it('refuses an invalid address with 400 and creates nothing', async () => {
		const mock = createPostgrestMock(world());
		const before = appsOf(mock).length;
		await withBridge(config, mock.fetchImpl, async (base) => {
			for (const launchUrl of ['http://localhost:3000', 'https://u:p@a.example', 'javascript:alert(1)', 'http://169.254.169.254/', '[fe80::1]', '[::ffff:169.254.169.254]', '', undefined]) {
				const refused = await send(base, '/api/marketplace/apps', asA, post({ title: 'x', custom: true, launchUrl }));
				assert.equal(refused.status, 400, `${launchUrl}: ${refused.text}`);
			}
			assert.equal(appsOf(mock).length, before);
		});
	});
});

describe('custom app update', () => {
	it('validates a changed launchUrl and keeps custom + external', async () => {
		const mock = createPostgrestMock(world());
		await withBridge(config, mock.fetchImpl, async (base) => {
			const bad = await send(base, `/api/marketplace/apps/${CUSTOM}`, asA, patch({ properties: customProps('printer.local') }));
			assert.equal(bad.status, 400, bad.text);
			assert.equal(valueOf(mock.page(CUSTOM), 'launchUrl'), 'https://a.example/');
			const good = await send(base, `/api/marketplace/apps/${CUSTOM}`, asA, patch({ properties: [prop('launchKind', 'embed'), prop('launchUrl', 'b.example')] }));
			assert.equal(good.status, 200, good.text);
			const row = mock.page(CUSTOM);
			assert.deepEqual([valueOf(row, 'custom'), valueOf(row, 'launchKind'), valueOf(row, 'launchUrl')], [true, 'external', 'https://b.example/']);
		});
	});

	it('refuses an update to a link-local address with 400 and keeps the stored address', async () => {
		const mock = createPostgrestMock(world());
		await withBridge(config, mock.fetchImpl, async (base) => {
			for (const url of ['http://169.254.169.254/', 'https://[fe80::1]/', 'http://[::ffff:169.254.169.254]/']) {
				const result = await send(base, `/api/marketplace/apps/${SHARED}`, asA, patch({ properties: customProps(url) }));
				assert.equal(result.status, 400, `${url}: ${result.text}`);
			}
			assert.equal(mock.page(SHARED).visibility, 'shared');
		});
	});

	it('reverts a shared custom app to private when its address changes (RL23)', async () => {
		const mock = createPostgrestMock(world());
		await withBridge(config, mock.fetchImpl, async (base) => {
			const result = await send(base, `/api/marketplace/apps/${SHARED}`, asA, patch({ properties: customProps('https://b.example/') }));
			assert.equal(result.status, 200, result.text);
			assert.equal(mock.page(SHARED).visibility, 'private');
			assert.deepEqual(mock.page(SHARED).collaborators, []);
		});
	});

	it('invalidates cached access when the revert narrows it, and only then', async () => {
		const mock = createPostgrestMock(world());
		await withBridge(config, mock.fetchImpl, async (base) => {
			const beforeTitle = accessTicketWorkspace(MARKETPLACE_WORKSPACE_ID);
			const titled = await send(base, `/api/marketplace/apps/${SHARED}`, asA, patch({ title: 'Renamed' }));
			assert.equal(titled.status, 200, titled.text);
			assert.equal(ticketIsCurrent(beforeTitle), true, 'a title edit changes no access column');
			const beforeRevert = accessTicketWorkspace(MARKETPLACE_WORKSPACE_ID);
			const moved = await send(base, `/api/marketplace/apps/${SHARED}`, asA, patch({ properties: customProps('https://b.example/') }));
			assert.equal(moved.status, 200, moved.text);
			assert.equal(ticketIsCurrent(beforeRevert), false, 'the revert to private must drop cached allows');
		});
	});

	it('never turns a plain app custom', async () => {
		const mock = createPostgrestMock(world());
		await withBridge(config, mock.fetchImpl, async (base) => {
			const result = await send(base, `/api/marketplace/apps/${PLAIN}`, asA, patch({ properties: [prop('custom', true)] }));
			assert.equal(result.status, 200, result.text);
			assert.equal(valueOf(mock.page(PLAIN), 'custom'), undefined);
		});
	});
});

describe('custom app publishing is disabled (RL22)', () => {
	it('refuses the publish endpoint and leaves the app private', async () => {
		const mock = createPostgrestMock(world());
		await withBridge(config, mock.fetchImpl, async (base) => {
			const result = await send(base, '/api/marketplace/publish', asA, post({ pageId: CUSTOM }));
			assert.equal(result.status, 403, result.text);
			assert.equal(mock.page(CUSTOM).visibility, 'private');
		});
	});

	it('refuses making it public or published through the generic page update', async () => {
		const mock = createPostgrestMock(world());
		await withBridge(config, mock.fetchImpl, async (base) => {
			const pub = await send(base, `/api/pages/${CUSTOM}`, asA, patch({ visibility: 'public' }));
			assert.equal(pub.status, 403, pub.text);
			const flag = await send(base, `/api/pages/${CUSTOM}`, asA, patch({ properties: [...customProps('https://a.example/'), prop('published', true)] }));
			assert.equal(flag.status, 403, flag.text);
			const bad = await send(base, `/api/pages/${CUSTOM}`, asA, patch({ properties: customProps('http://127.0.0.1') }));
			assert.equal(bad.status, 400, bad.text);
			assert.equal(mock.page(CUSTOM).visibility, 'private');
			assert.equal(valueOf(mock.page(CUSTOM), 'launchUrl'), 'https://a.example/');
		});
	});
});
