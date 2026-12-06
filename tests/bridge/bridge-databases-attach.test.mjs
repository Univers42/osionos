/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-databases-attach.test.mjs                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// H6 unit B (ADR 0089, ruling RM17–RM21): attach an external database through the
// plane-2 control-plane routes. The control plane and PostgREST are a fake fetch; the
// DSN must never come back in a body, an audit row, an upstream error or the console.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { verifyAppSessionToken } from '../../scripts/bridge-api.mjs';
import { createDatabaseAttachRoutes, h6AttachEnabled, PROBE_TIMEOUT_MS, probeBound } from '../../scripts/bridge-databases-attach.mjs';
import { bindRateLimitStore } from '../../scripts/bridge-ratelimit.mjs';
import { accountConfig, send, sessionToken, startBridgeWorld, USER_A, USER_B } from './support/account-world.mjs';
import { callRoute } from './support/route-call.mjs';

const KONG_KEY = 'h6-kong-consumer-key-never-in-a-body';
const TENANT = 'c0ffee00-0000-4000-8000-00000000beef';
const PASSWORD = 'pa55w0rd-SECRET-value';
const DSN = `postgresql://reader:${PASSWORD}@db.example.com:5432/app`;
const ON = { OSIONOS_H6_ATTACH: '1', OSIONOS_H6_KONG_KEY: KONG_KEY };

let seq = 0;
const uuid = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** A world: workspace `ws` owned by `owner`, with optional members and existing links. */
function world({ env = ON, members = {}, links = [], cp = {}, owner = null, probeTimeoutMs } = {}) {
	seq += 1;
	const ws = uuid(1000 + seq);
	const otherWs = uuid(5000 + seq);
	const ownerId = owner ?? uuid(9000 + seq);
	const config = { ...accountConfig(), baasTenantId: TENANT };
	const calls = [];
	const audits = [];
	const state = {
		links: [...links],
		cpList: cp.list ?? [],
		register: cp.register ?? (() => ({ status: 201, body: { id: 'db_new1', engine: 'postgresql', name: 'Sales', created_at: '2026-12-06T00:00:00Z' } })),
		probe: cp.probe ?? (() => ({ status: 200, body: { ok: true } })),
		remove: cp.remove ?? (() => ({ status: 204 })),
		linkInsert: cp.linkInsert ?? (() => ({ status: 201, body: [] })),
	};
	const json = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
	async function fetchImpl(href, init = {}) {
		const url = new URL(href);
		const method = init.method ?? 'GET';
		calls.push({ method, url, headers: init.headers ?? {}, body: init.body ? JSON.parse(init.body) : undefined, signal: init.signal });
		if (url.pathname === '/rest/v1/osionos_workspaces') {
			const id = url.searchParams.get('id')?.slice(3);
			return json(200, id === ws ? [{ id: ws, owner_id: ownerId, name: 'W' }] : (id === otherWs ? [{ id: otherWs, owner_id: uuid(7777), name: 'O' }] : []));
		}
		if (url.pathname === '/rest/v1/osionos_workspace_members') {
			const wsId = url.searchParams.get('workspace_id')?.slice(3);
			const userId = url.searchParams.get('user_id')?.slice(3);
			const role = wsId === ws ? members[userId] : undefined;
			return json(200, role ? [{ role }] : []);
		}
		if (url.pathname === '/rest/v1/osionos_workspace_databases') {
			if (method === 'POST') {
				const answer = state.linkInsert();
				if (answer.status < 300) state.links.push(JSON.parse(init.body));
				return json(answer.status, answer.body);
			}
			const byDb = url.searchParams.get('db_id')?.slice(3);
			const byWs = url.searchParams.get('workspace_id')?.slice(3);
			if (method === 'DELETE') {
				state.links = state.links.filter((row) => row.db_id !== byDb);
				return json(204);
			}
			return json(200, state.links.filter((row) => (byDb ? row.db_id === byDb : true) && (byWs ? row.workspace_id === byWs : true)));
		}
		if (url.origin === 'https://baas.local' && url.pathname.startsWith('/admin/v1/databases')) {
			const rest = url.pathname.slice('/admin/v1/databases'.length);
			if (method === 'POST' && rest === '/external') { const a = state.register(JSON.parse(init.body)); return json(a.status, a.body); }
			if (method === 'GET' && rest === '') return json(200, state.cpList);
			if (method === 'POST' && rest.endsWith('/probe')) { const a = await state.probe(init); return json(a.status, a.body); }
			if (method === 'DELETE') { const a = state.remove(); return json(a.status, a.body); }
		}
		return json(599, { error: 'unexpected', href });
	}
	const pg = { asService: () => ({ post: async (table, row) => { audits.push({ table, row }); } }) };
	const handler = createDatabaseAttachRoutes({ config, pg, verifySession: verifyAppSessionToken, env, fetchImpl, probeTimeoutMs });
	const as = (userId) => ({ authorization: `Bearer ${sessionToken(config, userId)}` });
	const call = (userId, method, path, body) => callRoute(handler, { method, path, body, headers: as(userId) });
	return { ws, otherWs, ownerId, config, calls, audits, state, handler, call, probeBound: probeBound(probeTimeoutMs) };
}

const attachBody = (ws, extra = {}) => ({ workspaceId: ws, engine: 'postgresql', name: 'Sales', dsn: DSN, ...extra });
const external = (id, extra = {}) => ({ id, tenant_id: TENANT, engine: 'postgresql', name: 'Sales', created_at: '2026-12-06T00:00:00Z', plane: 'external', ...extra });

/** Every byte the bridge wrote back, for the redaction checks. */
const leaks = (result) => [DSN, PASSWORD, KONG_KEY].filter((secret) => result.text.includes(secret) || JSON.stringify(result.headers).includes(secret));

describe('H6 attach: the flag', () => {
	it('A1 flag off: every H6 route answers 404 and no upstream is called', async () => {
		const w = world({ env: {} });
		for (const [method, path, body] of [['POST', '/api/databases', attachBody(w.ws)], ['POST', '/api/databases/db_1/test'], ['DELETE', '/api/databases/db_1'], ['GET', `/api/databases?plane=external&workspaceId=${w.ws}`]]) {
			const result = await w.call(w.ownerId, method, path, body);
			assert.equal(result.status, 404, `${method} ${path}`);
			assert.equal(result.handled, true);
		}
		assert.equal(w.calls.length, 0);
	});

	it('A2 the plain GET /api/databases and the existing database routes are left to their handlers', async () => {
		for (const env of [{}, ON]) {
			const w = world({ env });
			assert.equal((await w.call(w.ownerId, 'GET', '/api/databases')).handled, false);
			assert.equal((await w.call(w.ownerId, 'GET', '/api/databases/db_1/schema')).handled, false);
			assert.equal((await w.call(w.ownerId, 'POST', '/api/databases/db_1/probe')).handled, false);
		}
	});

	it('A3 the flag is on only for the exact value 1', () => {
		assert.equal(h6AttachEnabled({ OSIONOS_H6_ATTACH: '1' }), true);
		for (const value of [undefined, '', '0', 'true', 'yes']) assert.equal(h6AttachEnabled({ OSIONOS_H6_ATTACH: value }), false, String(value));
	});

	it('A4 flag on without the scoped Kong key or the tenant: 503 h6_unconfigured, nothing dialled', async () => {
		const w = world({ env: { OSIONOS_H6_ATTACH: '1' } });
		const result = await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws));
		assert.equal(result.status, 503);
		assert.equal(result.body.code, 'h6_unconfigured');
		assert.equal(w.calls.filter((c) => c.url.pathname.startsWith('/admin/')).length, 0);
	});
});

describe('H6 attach: POST /api/databases', () => {
	it('B1 the owner attaches: the DSN goes once to the plane-2 register route with the scoped key; only the id is kept', async () => {
		const w = world();
		const result = await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws, { tenantId: uuid(4242) }));
		assert.equal(result.status, 201);
		assert.deepEqual(result.body, { id: 'db_new1', engine: 'postgresql', name: 'Sales', revision: null, plane: 'external' });
		const register = w.calls.filter((c) => c.url.pathname === '/admin/v1/databases/external');
		assert.equal(register.length, 1);
		assert.equal(register[0].headers.apikey, KONG_KEY);
		assert.equal(register[0].headers['X-Baas-Tenant-Id'], TENANT, 'tenant from the server, never the body');
		assert.equal(register[0].body.connection_string, DSN);
		assert.equal(register[0].body.read_scoped, true);
		assert.equal(JSON.stringify(register[0].body).includes(uuid(4242)), false);
		assert.deepEqual(w.state.links.map(({ workspace_id: a, db_id: b, engine: c }) => [a, b, c]), [[w.ws, 'db_new1', 'postgresql']]);
		assert.equal(JSON.stringify(w.state.links).includes(PASSWORD), false);
		assert.deepEqual(leaks(result), []);
	});

	it('B2 an admin member may attach; a plain member is 403; a stranger is 404', async () => {
		const admin = uuid(31);
		const member = uuid(32);
		const w = world({ members: { [admin]: 'admin', [member]: 'member' } });
		assert.equal((await w.call(admin, 'POST', '/api/databases', attachBody(w.ws))).status, 201);
		assert.equal((await w.call(member, 'POST', '/api/databases', attachBody(w.ws))).status, 403);
		assert.equal((await w.call(USER_B, 'POST', '/api/databases', attachBody(w.ws))).status, 404);
	});

	it('B3 only the allowlisted engines; redis must be redis://', async () => {
		const w = world();
		for (const engine of ['mongodb', 'sqlite', 'http', 'POSTGRESQL', '']) {
			const result = await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws, { engine }));
			assert.equal(result.status, 400, engine);
			assert.equal(result.body.code, 'engine_not_allowed');
		}
		const plain = await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws, { engine: 'redis', dsn: 'http://cache.example.com:6379' }));
		assert.equal(plain.status, 400);
		assert.equal(w.calls.filter((c) => c.url.pathname.startsWith('/admin/')).length, 0);
	});

	it('B4 size caps: an oversize DSN, name or body is refused before any upstream call', async () => {
		const w = world();
		assert.equal((await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws, { dsn: `postgresql://a@db.example.com/${'x'.repeat(2100)}` }))).status, 400);
		assert.equal((await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws, { name: 'n'.repeat(81) }))).status, 400);
		assert.equal((await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws, { pad: 'p'.repeat(5000) }))).status, 413);
		assert.equal(w.calls.filter((c) => c.url.pathname.startsWith('/admin/')).length, 0);
	});

	it('B5 the advisory egress check refuses a private destination with a fixed message (HC47)', async () => {
		const w = world();
		for (const dsn of ['postgresql://u:p@10.0.2.2:5432/x', 'postgresql://u:p@127.0.0.1/x', 'mysql://u:p@169.254.169.254/x', 'postgresql://u:p@localhost/x']) {
			const result = await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws, { dsn }));
			assert.equal(result.status, 422, dsn);
			assert.equal(result.body.code, 'destination_refused');
			assert.equal(result.text.includes(dsn), false);
		}
		assert.equal(w.calls.filter((c) => c.url.pathname.startsWith('/admin/')).length, 0);
	});

	it('B6 an upstream error is mapped to a fixed message; its text (which may echo the DSN) is never relayed', async () => {
		const echo = { error: 'internal_error', message: `could not dial ${DSN}`, statusCode: 500 };
		const w = world({ cp: { register: () => ({ status: 500, body: echo }) } });
		const lines = [];
		const original = { log: console.log, error: console.error, warn: console.warn };
		for (const name of Object.keys(original)) console[name] = (...args) => lines.push(args.join(' '));
		let result;
		try {
			result = await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws));
		} finally {
			Object.assign(console, original);
		}
		assert.equal(result.status, 502);
		assert.deepEqual(leaks(result), []);
		assert.equal(lines.join('\n').includes(PASSWORD), false);
		const quota = world({ cp: { register: () => ({ status: 403, body: { error: 'mount_quota_exceeded', message: DSN } }) } });
		const refused = await quota.call(quota.ownerId, 'POST', '/api/databases', attachBody(quota.ws));
		assert.equal(refused.status, 403);
		assert.equal(refused.body.code, 'mount_quota_exceeded');
		assert.deepEqual(leaks(refused), []);
	});

	it('B7 the audit row is written before the register and carries no DSN', async () => {
		const w = world();
		await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws));
		assert.equal(w.audits.length, 1);
		assert.equal(w.audits[0].row.event_type, 'h6.database.attach');
		assert.equal(JSON.stringify(w.audits).includes(PASSWORD), false);
		assert.equal(JSON.stringify(w.audits).includes('db.example.com'), false);
	});

	it('B8 the link row failing: the registration is undone upstream and the answer is 503', async () => {
		const w = world({ cp: { linkInsert: () => ({ status: 500, body: { message: 'boom' } }) } });
		const result = await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws));
		assert.equal(result.status, 503);
		assert.equal(w.calls.filter((c) => c.method === 'DELETE' && c.url.pathname === '/admin/v1/databases/db_new1').length, 1);
	});
});

describe('H6 attach: test, delete, list', () => {
	const linked = (w, id = 'db_ext1', extra = {}) => {
		w.state.links.push({ workspace_id: w.ws, db_id: id, engine: 'postgresql', label: 'Sales' });
		w.state.cpList.push(external(id, extra));
	};

	it('C1 test: the probe answers {ok, ms} through the scoped key; audited', async () => {
		const w = world();
		linked(w);
		const result = await w.call(w.ownerId, 'POST', '/api/databases/db_ext1/test');
		assert.equal(result.status, 200);
		assert.equal(result.body.ok, true);
		assert.equal(Number.isFinite(result.body.ms), true);
		const probe = w.calls.find((c) => c.url.pathname === '/admin/v1/databases/db_ext1/probe');
		assert.equal(probe.headers.apikey, KONG_KEY);
		assert.equal(w.audits.at(-1).row.event_type, 'h6.database.test');
	});

	it('C2 test: the probe is cut at its bound (5 s at most) and reported as a timeout', async () => {
		assert.equal(PROBE_TIMEOUT_MS <= 5000, true);
		const w = world({ probeTimeoutMs: 20, cp: { probe: (init) => new Promise((resolve, reject) => {
			// AbortSignal.timeout is unref'd: without a ref'd handle the loop can drain before it fires.
			const keepAlive = setTimeout(() => {}, 1000);
			init.signal.addEventListener('abort', () => { clearTimeout(keepAlive); reject(init.signal.reason); });
		}) } });
		linked(w);
		const result = await w.call(w.ownerId, 'POST', '/api/databases/db_ext1/test');
		assert.equal(result.status, 200);
		assert.deepEqual({ ok: result.body.ok, class: result.body.class }, { ok: false, class: 'timeout' });
		assert.equal(world({ probeTimeoutMs: 60_000 }).probeBound, PROBE_TIMEOUT_MS, 'a larger bound is clamped');
	});

	it('C3 a db id of another workspace, an unknown id, or an internal mount is 404 for test, delete and list', async () => {
		const w = world();
		w.state.links.push({ workspace_id: w.otherWs, db_id: 'db_theirs', engine: 'postgresql', label: 'X' });
		w.state.cpList.push(external('db_theirs'));
		linked(w, 'db_internal', { plane: 'internal' });
		for (const id of ['db_theirs', 'db_nope', 'db_internal']) {
			assert.equal((await w.call(w.ownerId, 'POST', `/api/databases/${id}/test`)).status, 404, id);
			assert.equal((await w.call(w.ownerId, 'DELETE', `/api/databases/${id}`)).status, 404, id);
		}
		assert.equal((await w.call(w.ownerId, 'GET', `/api/databases?plane=external&workspaceId=${w.otherWs}`)).status, 404);
		assert.equal(w.calls.filter((c) => c.url.pathname.includes('/probe') || c.method === 'DELETE').length, 0);
	});

	it('C4 delete: 204, upstream removed, link row gone, audited', async () => {
		const w = world();
		linked(w);
		const result = await w.call(w.ownerId, 'DELETE', '/api/databases/db_ext1');
		assert.equal(result.status, 204);
		assert.equal(w.calls.filter((c) => c.method === 'DELETE' && c.url.pathname === '/admin/v1/databases/db_ext1').length, 1);
		assert.equal(w.state.links.length, 0);
		assert.equal(w.audits.at(-1).row.event_type, 'h6.database.detach');
	});

	it('C5 list: only this workspace\'s external databases, whitelisted fields, never a DSN', async () => {
		const w = world();
		linked(w);
		linked(w, 'db_internal', { plane: 'internal' });
		w.state.cpList.push(external('db_unlinked'));
		w.state.cpList[0].connection_string = DSN;
		const result = await w.call(w.ownerId, 'GET', `/api/databases?plane=external&workspaceId=${w.ws}`);
		assert.equal(result.status, 200);
		assert.deepEqual(result.body, { databases: [{ id: 'db_ext1', engine: 'postgresql', name: 'Sales', createdAt: '2026-12-06T00:00:00Z' }] });
		assert.deepEqual(leaks(result), []);
	});

	it('C6 a malformed id is 404 without any lookup', async () => {
		const w = world();
		assert.equal((await w.call(w.ownerId, 'DELETE', '/api/databases/..%2Fadmin')).status, 404);
		assert.equal(w.calls.length, 0);
	});
});

describe('H6 attach: rate limits (HC51, RM20)', () => {
	it('D1 per user: the attach bucket empties and answers 429 with retryAfterSeconds', async () => {
		const w = world();
		const statuses = [];
		for (let i = 0; i < 12; i += 1) statuses.push((await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws, { engine: 'mongodb' }))).status);
		assert.equal(statuses.includes(429), true);
		const last = await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws));
		assert.equal(last.status, 429);
		assert.equal(Number.isFinite(last.body.retryAfterSeconds), true);
	});

	it('D2 per workspace: two admins share the workspace bucket', async () => {
		const admins = Array.from({ length: 40 }, (_, i) => uuid(600 + i + seq * 100));
		const w = world({ members: Object.fromEntries(admins.map((id) => [id, 'admin'])) });
		const statuses = [];
		for (const admin of admins) statuses.push((await w.call(admin, 'POST', '/api/databases', attachBody(w.ws, { engine: 'mongodb' }))).status);
		assert.equal(statuses.includes(429), true);
	});

	it('D3 the shared store down: refused with 503 (fail closed)', async () => {
		const unbind = bindRateLimitStore({ incrWindow: async () => { throw Object.assign(new Error('kv down'), { status: 503 }); } });
		try {
			const w = world();
			const result = await w.call(w.ownerId, 'POST', '/api/databases', attachBody(w.ws));
			assert.equal(result.status, 503);
			assert.equal(result.body.code, 'rate_limit_unavailable');
			assert.equal(w.calls.filter((c) => c.url.pathname.startsWith('/admin/')).length, 0);
		} finally {
			unbind();
		}
	});

	it('D4 the query routes of an attached database share a per-user cap and then fall through', async () => {
		const w = world({ owner: USER_A });
		const results = [];
		for (let i = 0; i < 200; i += 1) results.push(await w.call(USER_A, 'GET', '/api/databases/db_ext1/tables/orders'));
		assert.equal(results[0].handled, false);
		const refused = results.find((r) => r.handled);
		assert.equal(refused?.status, 429);
	});
});

describe('the bridge mounts H6 dark (RM21)', () => {
	it('E1 the real dispatch answers 404 to every H6 route while the flag is unset', async (t) => {
		const { base, config } = await startBridgeWorld(t);
		const token = sessionToken(config);
		const body = { workspaceId: 'c0ffee00-0000-4000-8000-000000000001', engine: 'postgresql', name: 'Sales', dsn: DSN };
		for (const [method, path] of [['POST', '/api/databases'], ['POST', '/api/databases/db_1/test'], ['DELETE', '/api/databases/db_1'], ['GET', '/api/databases?plane=external']]) {
			const result = await send(base, path, { method, token, body: method === 'POST' ? body : undefined });
			assert.equal(result.status, 404, `${method} ${path}`);
			assert.equal(result.text.includes('pa55w0rd'), false);
		}
	});
});
