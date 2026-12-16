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
			assert.equal(valueOf(row, 'launchUrl'), 'http://192.168.1.1:8443/');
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

describe('custom app widget (apps-os AO58)', () => {
	const WIDGET = { window: true, widget: { path: '/tile', w: 2, h: 2 } };
	// Our own hosts come from the deployment's configuration, never from the code.
	const ours = harnessConfig({ env: { OSIONOS_OWN_SITES: 'osionos.example, https://api.other-own.example:4000' } });
	const asOwner = sessionHeaders(ours, IDS.userA, IDS.homeA);

	it('stores a widget, and refuses one framed from our own site on both write paths', async () => {
		const mock = createPostgrestMock(world());
		await withBridge(ours, mock.fetchImpl, async (base) => {
			const kept = await send(base, `/api/marketplace/apps/${CUSTOM}`, asOwner, patch({ properties: [...customProps('https://a.example/'), prop('surfaces', WIDGET)] }));
			assert.equal(kept.status, 200, kept.text);
			assert.deepEqual(valueOf(mock.page(CUSTOM), 'surfaces'), WIDGET);
			for (const [path, address] of [[`/api/marketplace/apps/${CUSTOM}`, 'https://evil.osionos.example/'], [`/api/pages/${CUSTOM}`, 'https://x.other-own.example/']]) {
				const moved = await send(base, path, asOwner, patch({ properties: customProps(address) }));
				assert.equal(moved.status, 400, moved.text);
				assert.match(moved.text, /widget/i);
				assert.equal(valueOf(mock.page(CUSTOM), 'launchUrl'), 'https://a.example/');
			}
			const malformed = await send(base, `/api/marketplace/apps/${CUSTOM}`, asOwner, patch({ properties: [...customProps('https://a.example/'), prop('surfaces', { widget: { path: '/tile', w: 0, h: 2 } })] }));
			assert.equal(malformed.status, 400, malformed.text);
			assert.deepEqual(valueOf(mock.page(CUSTOM), 'surfaces'), WIDGET);
		});
	});
});

describe('custom app delete', () => {
	const SIBLING = 'a8a8a8a8-1111-4111-8111-a8a8a8a8a8a8';
	const SEEDED = 'a9a9a9a9-1111-4111-8111-a9a9a9a9a9a9';
	const asB = sessionHeaders(config, IDS.userB, IDS.homeB);
	const del = { method: 'DELETE' };
	const childId = (app, n) => `${app.slice(0, 33)}${String(n).padStart(3, '0')}`;
	const subPage = (id, parent, owner = IDS.userA) => ({ ...appRow(id, 'private', []), parent_page_id: parent, database_id: null, surface: 'page', owner_id: owner });

	function deleteWorld() {
		const seed = world();
		seed.osionos_pages.push(
			appRow(SIBLING, 'private', customProps('https://c.example/')),
			{ ...appRow(SEEDED, 'public', [prop('launchKind', 'embed')]), owner_id: IDS.userB },
			subPage(childId(CUSTOM, 1), CUSTOM), subPage(childId(CUSTOM, 2), CUSTOM),
			subPage(childId(CUSTOM, 3), childId(CUSTOM, 1)),
			subPage(childId(SIBLING, 1), SIBLING), subPage(childId(SHARED, 1), SHARED),
		);
		return seed;
	}
	const ids = (mock) => new Set(mock.rows('osionos_pages').map((row) => row.id));

	it('answers 401 without a session and deletes nothing', async () => {
		const mock = createPostgrestMock(deleteWorld());
		const before = mock.rows('osionos_pages').length;
		await withBridge(config, mock.fetchImpl, async (base) => {
			const result = await send(base, `/api/marketplace/apps/${CUSTOM}`, {}, del);
			assert.equal(result.status, 401, result.text);
			assert.equal(mock.rows('osionos_pages').length, before);
		});
	});

	it('answers 404 to anyone but the creator, even a collaborator, and deletes nothing', async () => {
		const mock = createPostgrestMock(deleteWorld());
		const before = mock.rows('osionos_pages').length;
		await withBridge(config, mock.fetchImpl, async (base) => {
			for (const app of [CUSTOM, SHARED]) {
				const result = await send(base, `/api/marketplace/apps/${app}`, asB, del);
				assert.equal(result.status, 404, `${app}: ${result.text}`);
			}
			assert.equal(mock.rows('osionos_pages').length, before);
		});
	});

	it('never removes a non-custom app or one the caller did not create', async () => {
		const mock = createPostgrestMock(deleteWorld());
		await withBridge(config, mock.fetchImpl, async (base) => {
			const plain = await send(base, `/api/marketplace/apps/${PLAIN}`, asA, del);
			assert.equal(plain.status, 403, plain.text);
			const seeded = await send(base, `/api/marketplace/apps/${SEEDED}`, asA, del);
			assert.equal(seeded.status, 404, seeded.text);
			assert.ok(mock.page(PLAIN) && mock.page(SEEDED));
		});
	});

	it('refuses an id that is not a uuid with 422, so nothing reaches the filter', async () => {
		const mock = createPostgrestMock(deleteWorld());
		const before = mock.rows('osionos_pages').length;
		await withBridge(config, mock.fetchImpl, async (base) => {
			for (const raw of ['not-a-uuid', encodeURIComponent(`${CUSTOM},id.neq.0`), encodeURIComponent('*')]) {
				const result = await send(base, `/api/marketplace/apps/${raw}`, asA, del);
				assert.equal(result.status, 422, `${raw}: ${result.text}`);
			}
			assert.equal(mock.rows('osionos_pages').length, before);
		});
	});

	it('removes the app and its whole subtree, and nothing outside it', async () => {
		const mock = createPostgrestMock(deleteWorld());
		const subtree = [CUSTOM, childId(CUSTOM, 1), childId(CUSTOM, 2), childId(CUSTOM, 3)];
		const others = [...ids(mock)].filter((id) => !subtree.includes(id));
		await withBridge(config, mock.fetchImpl, async (base) => {
			const result = await send(base, `/api/marketplace/apps/${CUSTOM}`, asA, del);
			assert.equal(result.status, 200, result.text);
			assert.deepEqual(new Set(result.body.deletedIds), new Set(subtree));
			const left = ids(mock);
			for (const id of subtree) assert.equal(left.has(id), false, `${id} should be gone`);
			for (const id of others) assert.equal(left.has(id), true, `${id} should stay`);
		});
	});

	it('removes a shared app for its creator; a collaborator then finds it gone without a 500', async () => {
		const mock = createPostgrestMock(deleteWorld());
		await withBridge(config, mock.fetchImpl, async (base) => {
			const result = await send(base, `/api/marketplace/apps/${SHARED}`, asA, del);
			assert.equal(result.status, 200, result.text);
			assert.equal(ids(mock).has(childId(SHARED, 1)), false);
			const installed = await send(base, '/api/marketplace/installed', asB);
			assert.equal(installed.status, 200, installed.text);
			const gone = await send(base, `/api/marketplace/apps/${SHARED}`, asB);
			assert.equal(gone.status, 404, gone.text);
		});
	});

	it('refuses with 409 and deletes nothing when a sub-page belongs to someone else', async () => {
		const seed = deleteWorld();
		seed.osionos_pages.push(subPage(childId(CUSTOM, 9), childId(CUSTOM, 2), IDS.userB));
		const mock = createPostgrestMock(seed);
		const before = mock.rows('osionos_pages').length;
		await withBridge(config, mock.fetchImpl, async (base) => {
			const result = await send(base, `/api/marketplace/apps/${CUSTOM}`, asA, del);
			assert.equal(result.status, 409, result.text);
			assert.equal(mock.rows('osionos_pages').length, before);
		});
	});

	it('drops cached access for the marketplace workspace', async () => {
		const mock = createPostgrestMock(deleteWorld());
		await withBridge(config, mock.fetchImpl, async (base) => {
			const ticket = accessTicketWorkspace(MARKETPLACE_WORKSPACE_ID);
			const result = await send(base, `/api/marketplace/apps/${SHARED}`, asA, del);
			assert.equal(result.status, 200, result.text);
			assert.equal(ticketIsCurrent(ticket), false);
		});
	});
});
