/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-app-approvals.test.mjs                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { MARKETPLACE_WORKSPACE_ID } from '../../scripts/bridge-page-read.mjs';
import { addressDigest, appApprovalsEnabled } from '../../scripts/bridge-app-approvals.mjs';
import { IDS, createPostgrestMock, harnessConfig, sessionHeaders, withBridge } from './support/bridge-harness.mjs';

// The workspace app approval routes against the real bridge and a PostgREST stand-in
// (asap#281, ruling apps-os AO48-AO52, AO56). The rule table itself is
// bridge-app-approval-rules.test.mjs; this file proves the routes answer by it and by nothing else.

const config = harnessConfig();
const ON = { env: { OSIONOS_APP_APPROVALS: '1' } };
const WS = IDS.team;
const OTHER_WS = 'c2c2c2c2-3333-4333-8333-c2c2c2c2c2c2';
const OWNER = IDS.userA;
const ADMIN = 'cccccccc-3333-4333-8333-cccccccccccc';
const EDITOR = IDS.userB;
const VIEWER = 'dededede-3333-4333-8333-dededededede';
const STRANGER = 'eeeeeeee-5555-4555-8555-eeeeeeeeeeee';
const STAFF = 'f0f0f0f0-6666-4666-8666-f0f0f0f0f0f0';
const appId = (n) => `a99a99a${n}-0000-4000-8000-000000000000`;
const [PENDING, APPROVED, REFUSED, MINE, THEIRS, PUBLISHED, ELSEWHERE] = [1, 2, 3, 4, 5, 6, 7].map(appId);

const actors = {
	owner: sessionHeaders(config, OWNER, IDS.homeA),
	admin: sessionHeaders(config, ADMIN, 'c1c1c1c1-3333-4333-8333-c1c1c1c1c1c1', [WS]),
	editor: sessionHeaders(config, EDITOR, IDS.homeB, [WS]),
	viewer: sessionHeaders(config, VIEWER, 'd1d1d1d1-3333-4333-8333-d1d1d1d1d1d1', [WS]),
	stranger: sessionHeaders(config, STRANGER, 'e1e1e1e1-5555-4555-8555-e1e1e1e1e1e1'),
	// A platform administrator who is not in the workspace: the claim is in the token, and counts for nothing here.
	staff: sessionHeaders(config, STAFF, 'f1f1f1f1-6666-4666-8666-f1f1f1f1f1f1', [], true),
};

const prop = (key, value) => ({ key, label: key, type: 'text', value });
const customProps = (url) => [prop('custom', true), prop('launchKind', 'external'), prop('launchUrl', url)];
const app = (id, owner, url, extra = {}) => ({
	id, workspace_id: MARKETPLACE_WORKSPACE_ID, owner_id: owner, visibility: 'private', title: `app ${id.slice(7, 8)}`, icon: null,
	surface: 'app', properties: customProps(url), content: [], collaborators: [], archived_at: null,
	created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-01T00:00:00.000Z', ...extra,
});
const member = (user, role) => ({ workspace_id: WS, user_id: user, role, permissions: ['read'] });
const approval = (id, state, at, extra = {}) => ({
	scope_kind: 'workspace', scope_id: WS, app_id: id, state, requested_by: EDITOR, created_at: at,
	decided_by: state === 'pending' ? null : OWNER, decided_at: state === 'pending' ? null : '2026-12-02T00:00:00.000000+00:00',
	approved_address_digest: state === 'approved' ? addressDigest(customProps(`https://app${id.slice(7, 8)}.example/`)) : null, ...extra,
});

function world() {
	return {
		osionos_workspaces: [{ id: WS, owner_id: OWNER, name: 'Team', slug: 'team' }, { id: OTHER_WS, owner_id: OWNER, name: 'Second', slug: 'second' }],
		osionos_workspace_members: [member(OWNER, 'owner'), member(ADMIN, 'admin'), member(EDITOR, 'editor'), member(VIEWER, 'viewer')],
		osionos_pages: [
			app(PENDING, EDITOR, 'https://app1.example/'), app(APPROVED, EDITOR, 'https://app2.example/'), app(REFUSED, EDITOR, 'https://app3.example/'),
			app(MINE, EDITOR, 'http://192.168.1.20:8123/'), app(THEIRS, VIEWER, 'https://app5.example/'),
			app(PUBLISHED, EDITOR, 'https://app6.example/', { visibility: 'public', properties: [prop('published', true), prop('launchUrl', 'https://app6.example/')] }),
			// A page outside the marketplace that calls itself an app: its address was never checked.
			app(ELSEWHERE, EDITOR, 'javascript:alert(1)', { workspace_id: WS }),
		],
		osionos_app_approvals: [
			approval(PENDING, 'pending', '2026-12-01T00:00:03.000000+00:00'),
			approval(APPROVED, 'approved', '2026-12-01T00:00:02.000000+00:00'),
			approval(REFUSED, 'refused', '2026-12-01T00:00:01.000000+00:00'),
		],
		osionos_bridge_audit_events: [],
	};
}

// The mock compares a quoted cursor value with its quotes on; real PostgREST unquotes it.
const unquoteKeysetCursor = (fetchImpl) => (url, init) => fetchImpl(String(url).replace(/or=\([^&]*\)/, (found) => found.replaceAll('%22', '')), init);

/** One request against a fresh bridge. `seed` may be a world the test already shaped. */
async function request(actor, method, route, { body, seed = world(), server = ON, failWhen } = {}) {
	const mock = createPostgrestMock(seed, failWhen ? { failWhen } : {});
	const result = await withBridge(config, unquoteKeysetCursor(mock.fetchImpl), async (base) => {
		const response = await fetch(`${base}${route}`, { method, headers: actors[actor], body: body === undefined ? undefined : JSON.stringify(body) });
		const text = await response.text();
		return { status: response.status, text, body: text ? JSON.parse(text) : null };
	}, server);
	return { ...result, mock };
}

/** One call to the approval routes of a workspace. */
const call = (actor, method, path, { id = WS, ...options } = {}) => request(actor, method, `/api/workspaces/${id}/apps${path}`, options);

const rowsOf = (mock) => mock.rows('osionos_app_approvals');
const rowOf = (mock, id, scope = WS) => rowsOf(mock).find((row) => row.app_id === id && row.scope_id === scope);
const audits = (mock) => mock.rows('osionos_bridge_audit_events').map((row) => [row.event_type, row.details.from, row.details.to]);
const listed = (result) => result.body.apps.map((entry) => [entry.app._id, entry.state]);
const STATE_APP = { pending: PENDING, approved: APPROVED, refused: REFUSED };

describe('the flag', () => {
	it('reads only "1" as on', () => {
		assert.equal(appApprovalsEnabled({ OSIONOS_APP_APPROVALS: '1' }), true);
		for (const value of [undefined, '', '0', 'true', 'yes']) assert.equal(appApprovalsEnabled({ OSIONOS_APP_APPROVALS: value }), false, String(value));
	});

	it('off: every route answers 404 and the table is never asked', async () => {
		for (const [method, path, body] of [['GET', ''], ['POST', '', { appId: MINE }], ['GET', `/${APPROVED}`], ['GET', `/${APPROVED}/launch`], ['POST', `/${PENDING}/decision`, { decision: 'approve' }], ['DELETE', `/${PENDING}`]]) {
			const result = await call('owner', method, path, { body, server: {} });
			assert.equal(result.status, 404, `${method} ${path}`);
			assert.equal(result.mock.calls.filter((entry) => entry.table === 'osionos_app_approvals').length, 0, `${method} ${path}`);
		}
	});
});

describe('AO50: role x state x action, over the routes', () => {
	// Columns: detail, launch, approve, refuse. The list is asserted as what each role is shown.
	const EXPECTED = {
		owner: { pending: [200, 403, 200, 200], approved: [200, 200, 200, 200], refused: [200, 403, 200, 200] },
		admin: { pending: [200, 403, 200, 200], approved: [200, 200, 200, 200], refused: [200, 403, 200, 200] },
		editor: { pending: [404, 404, 403, 403], approved: [200, 200, 403, 403], refused: [404, 404, 403, 403] },
		viewer: { pending: [404, 404, 403, 403], approved: [200, 200, 403, 403], refused: [404, 404, 403, 403] },
		stranger: { pending: [404, 404, 404, 404], approved: [404, 404, 404, 404], refused: [404, 404, 404, 404] },
		staff: { pending: [404, 404, 404, 404], approved: [404, 404, 404, 404], refused: [404, 404, 404, 404] },
	};
	for (const [actor, states] of Object.entries(EXPECTED)) {
		it(`${actor}`, async () => {
			for (const [state, expected] of Object.entries(states)) {
				const id = STATE_APP[state];
				const got = [
					(await call(actor, 'GET', `/${id}`)).status,
					(await call(actor, 'GET', `/${id}/launch`)).status,
					(await call(actor, 'POST', `/${id}/decision`, { body: { decision: 'approve' } })).status,
					(await call(actor, 'POST', `/${id}/decision`, { body: { decision: 'refuse' } })).status,
				];
				assert.deepEqual(got, expected, `${actor} / ${state}`);
			}
		});
	}

	it('a member is listed what is approved, a decider the whole queue newest first, anyone else 404', async () => {
		const queue = [[PENDING, 'pending'], [APPROVED, 'approved'], [REFUSED, 'refused']];
		for (const actor of ['owner', 'admin']) {
			const result = await call(actor, 'GET', '');
			assert.deepEqual([result.status, result.body.canDecide, listed(result)], [200, true, queue], actor);
		}
		for (const actor of ['editor', 'viewer']) {
			const result = await call(actor, 'GET', '');
			assert.deepEqual([result.status, result.body.canDecide, listed(result)], [200, false, [[APPROVED, 'approved']]], actor);
		}
		for (const actor of ['stranger', 'staff']) assert.equal((await call(actor, 'GET', '')).status, 404, actor);
	});

	it('a refusal by role writes nothing and audits nothing', async () => {
		for (const actor of ['editor', 'viewer', 'stranger', 'staff']) {
			const result = await call(actor, 'POST', `/${PENDING}/decision`, { body: { decision: 'approve' } });
			assert.equal(rowOf(result.mock, PENDING).state, 'pending', actor);
			assert.deepEqual(audits(result.mock), [], actor);
		}
	});
});

describe('sharing an app into a workspace (AO48, AO49)', () => {
	it('a member shares their own app: pending, in that workspace only, audited first', async () => {
		const result = await call('editor', 'POST', '', { body: { appId: MINE } });
		assert.equal(result.status, 201, result.text);
		assert.deepEqual([result.body.shared.app._id, result.body.shared.state, result.body.shared.requestedBy], [MINE, 'pending', EDITOR]);
		const row = rowOf(result.mock, MINE);
		assert.deepEqual([row.state, row.requested_by, row.decided_by, row.approved_address_digest], ['pending', EDITOR, null, null]);
		assert.equal(rowsOf(result.mock).filter((entry) => entry.app_id === MINE).length, 1);
		assert.equal(rowOf(result.mock, MINE, OTHER_WS), undefined);
		assert.deepEqual(audits(result.mock), [['apps.approval.request', null, 'pending']]);
		const writes = result.mock.calls.filter((entry) => entry.method !== 'GET').map((entry) => entry.table);
		assert.deepEqual(writes, ['osionos_bridge_audit_events', 'osionos_app_approvals']);
	});

	it('an app that was never shared is in no workspace list, for anyone', async () => {
		for (const actor of ['owner', 'editor']) assert.equal(listed(await call(actor, 'GET', '')).some(([id]) => id === MINE), false, actor);
		assert.equal((await call('owner', 'GET', `/${MINE}`)).status, 404);
		assert.equal((await call('editor', 'GET', `/${MINE}/launch`)).status, 404);
	});

	it('only one\'s own private app can be shared; anything else reads as missing', async () => {
		for (const [what, id] of [['someone else\'s app', THEIRS], ['a published catalogue app', PUBLISHED], ['a page outside the marketplace', ELSEWHERE], ['no such app', IDS.missing]]) {
			const result = await call('editor', 'POST', '', { body: { appId: id } });
			assert.equal(result.status, 404, what);
			assert.equal(rowOf(result.mock, id), undefined, what);
		}
		assert.equal((await call('editor', 'POST', '', { body: { appId: 'nope' } })).status, 422);
		assert.equal((await call('stranger', 'POST', '', { body: { appId: MINE } })).status, 404);
	});

	it('sharing again changes nothing, except after a refusal, which asks again', async () => {
		const again = await call('editor', 'POST', '', { body: { appId: APPROVED } });
		assert.deepEqual([again.status, again.body.shared.state, rowOf(again.mock, APPROVED).state, audits(again.mock)], [200, 'approved', 'approved', []]);
		const asked = await call('editor', 'POST', '', { body: { appId: REFUSED } });
		assert.deepEqual([asked.status, asked.body.shared.state], [200, 'pending']);
		const row = rowOf(asked.mock, REFUSED);
		assert.deepEqual([row.state, row.decided_by, row.decided_at], ['pending', null, null]);
		assert.deepEqual(audits(asked.mock), [['apps.approval.request', 'refused', 'pending']]);
	});
});

describe('deciding (AO50, AO56)', () => {
	it('an approval names who, when and for which address; the audit row is written first', async () => {
		const result = await call('admin', 'POST', `/${PENDING}/decision`, { body: { decision: 'approve' } });
		assert.equal(result.status, 200, result.text);
		const row = rowOf(result.mock, PENDING);
		assert.deepEqual([row.state, row.decided_by, row.approved_address_digest], ['approved', ADMIN, addressDigest(customProps('https://app1.example/'))]);
		assert.match(row.decided_at, /^\d{4}-\d\d-\d\dT/);
		assert.deepEqual(audits(result.mock), [['apps.approval.decide', 'pending', 'approved']]);
		assert.deepEqual(result.mock.calls.filter((entry) => entry.method !== 'GET').map((entry) => entry.table), ['osionos_bridge_audit_events', 'osionos_app_approvals']);
	});

	it('a refusal of an approved app takes it away from members and keeps no digest', async () => {
		const seed = world();
		const result = await call('owner', 'POST', `/${APPROVED}/decision`, { body: { decision: 'refuse' }, seed });
		const row = rowOf(result.mock, APPROVED);
		assert.deepEqual([result.status, row.state, row.decided_by, row.approved_address_digest], [200, 'refused', OWNER, null]);
		assert.deepEqual(audits(result.mock), [['apps.approval.decide', 'approved', 'refused']]);
		const after = { ...seed, osionos_app_approvals: rowsOf(result.mock) };
		assert.deepEqual(listed(await call('viewer', 'GET', '', { seed: after })), []);
		assert.equal((await call('viewer', 'GET', `/${APPROVED}/launch`, { seed: after })).status, 404);
	});

	it('anything but approve or refuse is refused, and an app that is not here is 404', async () => {
		for (const decision of [undefined, 'pending', 'APPROVE', 1]) assert.equal((await call('owner', 'POST', `/${PENDING}/decision`, { body: { decision } })).status, 422, String(decision));
		assert.equal((await call('owner', 'POST', `/${MINE}/decision`, { body: { decision: 'approve' } })).status, 404);
	});

	it('no audit row, no decision', async () => {
		const failWhen = (entry) => (entry.table === 'osionos_bridge_audit_events' ? { status: 500, body: { message: 'down' } } : null);
		const result = await call('owner', 'POST', `/${PENDING}/decision`, { body: { decision: 'approve' }, failWhen });
		assert.equal(result.status, 503, result.text);
		assert.equal(rowOf(result.mock, PENDING).state, 'pending');
	});
});

describe('an approval is for an address (AO52)', () => {
	const moved = () => {
		const seed = world();
		seed.osionos_pages.find((row) => row.id === APPROVED).properties = customProps('http://10.0.0.9/');
		return seed;
	};

	it('an app whose address changed is gone for members and back in the queue for deciders', async () => {
		assert.deepEqual(listed(await call('viewer', 'GET', '', { seed: moved() })), []);
		assert.equal((await call('editor', 'GET', `/${APPROVED}`, { seed: moved() })).status, 404);
		assert.equal((await call('editor', 'GET', `/${APPROVED}/launch`, { seed: moved() })).status, 404);
		const queue = await call('owner', 'GET', '', { seed: moved() });
		const entry = queue.body.apps.find((shared) => shared.app._id === APPROVED);
		assert.deepEqual([entry.state, entry.addressChanged, entry.decidedBy, entry.decidedAt], ['pending', true, null, null]);
		assert.equal((await call('owner', 'GET', `/${APPROVED}/launch`, { seed: moved() })).status, 403);
	});

	it('approving again is for the new address, and members are sent there', async () => {
		const seed = moved();
		const decided = await call('owner', 'POST', `/${APPROVED}/decision`, { body: { decision: 'approve' }, seed });
		assert.deepEqual(audits(decided.mock), [['apps.approval.decide', 'pending', 'approved']]);
		const after = { ...seed, osionos_app_approvals: rowsOf(decided.mock) };
		const launch = await call('viewer', 'GET', `/${APPROVED}/launch`, { seed: after });
		assert.deepEqual([launch.status, launch.body.url], [200, 'http://10.0.0.9/']);
	});
});

describe('the owner changes the address of an approved app (AO52, AO56)', () => {
	// The two paths that write an app row: its own route, and the generic page update.
	const WRITES = [['the app route', `/api/marketplace/apps/${APPROVED}`], ['the page route', `/api/pages/${APPROVED}`]];
	const moved = { properties: customProps('https://elsewhere.example/') };
	const writesOf = (mock) => mock.calls.filter((entry) => entry.method !== 'GET').map((entry) => entry.table);
	const elsewhere = () => {
		const seed = world();
		seed.osionos_workspace_members.push({ ...member(EDITOR, 'editor'), workspace_id: OTHER_WS });
		seed.osionos_app_approvals.push({ ...approval(APPROVED, 'approved', '2026-12-01T00:00:04.000000+00:00'), scope_id: OTHER_WS });
		return seed;
	};

	for (const [name, route] of WRITES) {
		it(`${name}: every workspace that approved it has it pending again, each audited before the address is written`, async () => {
			const result = await request('editor', 'PATCH', route, { body: moved, seed: elsewhere() });
			assert.equal(result.status, 200, result.text);
			for (const scope of [WS, OTHER_WS]) {
				const row = rowOf(result.mock, APPROVED, scope);
				assert.deepEqual([row.state, row.decided_by, row.decided_at, row.approved_address_digest], ['pending', null, null, null], scope);
			}
			const events = result.mock.rows('osionos_bridge_audit_events');
			assert.deepEqual(events.map((row) => [row.event_type, row.actor_id, row.details.scopeId, row.details.appId, row.details.from, row.details.to]).sort(),
				[WS, OTHER_WS].map((scope) => ['apps.approval.reset', EDITOR, scope, APPROVED, 'approved', 'pending']).sort());
			assert.deepEqual(writesOf(result.mock), ['osionos_bridge_audit_events', 'osionos_bridge_audit_events', 'osionos_app_approvals', 'osionos_pages']);
			assert.equal(rowOf(result.mock, PENDING).state, 'pending');
			assert.equal(rowOf(result.mock, REFUSED).state, 'refused');
		});

		it(`${name}: an edit that keeps the address resets nothing`, async () => {
			const result = await request('editor', 'PATCH', route, { body: { title: 'Renamed', properties: customProps('https://app2.example/') } });
			assert.equal(result.status, 200, result.text);
			assert.equal(rowOf(result.mock, APPROVED).state, 'approved');
			assert.deepEqual(audits(result.mock), []);
		});

		it(`${name}: no audit row, no new address`, async () => {
			const failWhen = (entry) => (entry.table === 'osionos_bridge_audit_events' ? { status: 500, body: { message: 'down' } } : null);
			const result = await request('editor', 'PATCH', route, { body: moved, failWhen });
			assert.equal(result.status, 503, result.text);
			assert.equal(rowOf(result.mock, APPROVED).state, 'approved');
			assert.deepEqual(result.mock.rows('osionos_pages').find((row) => row.id === APPROVED).properties, customProps('https://app2.example/'));
		});

		it(`${name}: with the flag off the address changes and the approvals table is never asked`, async () => {
			const result = await request('editor', 'PATCH', route, { body: moved, server: {} });
			assert.equal(result.status, 200, result.text);
			assert.equal(result.mock.calls.filter((entry) => entry.table === 'osionos_app_approvals').length, 0);
		});
	}

	it('an app nobody approved costs one read and no write', async () => {
		const result = await request('editor', 'PATCH', `/api/marketplace/apps/${MINE}`, { body: moved });
		assert.equal(result.status, 200, result.text);
		assert.deepEqual(result.mock.calls.filter((entry) => entry.table === 'osionos_app_approvals').map((entry) => entry.method), ['GET']);
		assert.deepEqual(audits(result.mock), []);
	});
});

describe('opening an approved app', () => {
	it('hands over the address as the address rule writes it', async () => {
		const launch = await call('viewer', 'GET', `/${APPROVED}/launch`);
		assert.deepEqual([launch.status, launch.body], [200, { ok: true, url: 'https://app2.example/' }]);
	});

	it('an address the rule refuses is never handed over, approved or not', async () => {
		const seed = world();
		const bad = customProps('javascript:alert(1)');
		seed.osionos_pages.find((row) => row.id === APPROVED).properties = bad;
		seed.osionos_app_approvals.find((row) => row.app_id === APPROVED).approved_address_digest = addressDigest(bad);
		const launch = await call('viewer', 'GET', `/${APPROVED}/launch`, { seed });
		assert.equal(launch.status, 409, launch.text);
		assert.equal(launch.text.includes('javascript'), false);
	});

	it('an archived app is gone, whatever its row says', async () => {
		const seed = world();
		seed.osionos_pages.find((row) => row.id === APPROVED).archived_at = '2026-12-03T00:00:00Z';
		assert.equal((await call('viewer', 'GET', `/${APPROVED}/launch`, { seed })).status, 404);
		assert.deepEqual(listed(await call('owner', 'GET', '', { seed })).map(([id]) => id), [PENDING, REFUSED]);
	});
});

describe('taking an app back out', () => {
	it('the member who shared it, or a decider, removes it; nobody else can tell it is there', async () => {
		const own = await call('editor', 'DELETE', `/${PENDING}`);
		assert.deepEqual([own.status, rowOf(own.mock, PENDING), audits(own.mock)], [200, undefined, [['apps.approval.remove', 'pending', null]]]);
		const decider = await call('admin', 'DELETE', `/${APPROVED}`);
		assert.deepEqual([decider.status, rowOf(decider.mock, APPROVED)], [200, undefined]);
		for (const actor of ['viewer', 'stranger', 'staff']) {
			const result = await call(actor, 'DELETE', `/${PENDING}`);
			assert.equal(result.status, 404, actor);
			assert.equal(rowOf(result.mock, PENDING).state, 'pending', actor);
		}
		assert.equal((await call('owner', 'DELETE', `/${MINE}`)).status, 404);
	});
});

describe('a long queue comes in pages', () => {
	it('two per page: no row twice, none missing, and the cursor ends', async () => {
		const seed = world();
		const first = await call('owner', 'GET', '?limit=2', { seed });
		assert.deepEqual([listed(first).map(([id]) => id), typeof first.body.nextCursor], [[PENDING, APPROVED], 'string']);
		const second = await call('owner', 'GET', `?limit=2&cursor=${encodeURIComponent(first.body.nextCursor)}`, { seed });
		assert.deepEqual([listed(second).map(([id]) => id), second.body.nextCursor], [[REFUSED], null]);
		assert.equal((await call('owner', 'GET', '?cursor=not-a-cursor', { seed })).status, 422);
	});
});
