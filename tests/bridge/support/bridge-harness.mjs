/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-harness.mjs                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// HTTP harness for the bridge's page-ACL tests: an in-memory PostgREST, the query-router
// record read, session tokens for two members of one team workspace, and a server runner.
// Every request is logged so a test can prove a call did — or did not — happen.
// Ponytail: eq/in/gt compare case-insensitively (right for uuid columns, wrong for text
// columns differing only by case); `order` is honoured only as `id.asc`, `user_id.asc` and
// the flat full list's `updated_at.desc,id.asc` (nulls first, ids as raw lowercase strings),
// every other value is ignored (insertion order); wfts is a substring match over
// title+content, not stemming. A `failWhen` answer may carry `headers` (a Content-Range).
// Ponytail: every GET whose `select` contains an embed goes to the strict embed stub
// (embed-postgrest.mjs), which honours `updated_at.desc` and throws on any other order.

import { randomUUID } from 'node:crypto';
import { isEmbedRead, readEmbed } from './embed-postgrest.mjs';
import { EDGE_RPCS } from './bridge-harness-rpcs.mjs';
import { configFromEnv, createBridgeServer, createUserSession, validateBridgePayload } from '../../../scripts/bridge-api.mjs';

const BAAS_URL = 'http://baas.local'; // NOSONAR S5332: internal docker-network / test-double URL, TLS ends at the edge
const QUERY_ROUTER_URL = 'http://query-router.local'; // NOSONAR S5332: internal docker-network / test-double URL, TLS ends at the edge
const RESERVED_PARAMS = new Set(['select', 'order', 'limit', 'on_conflict', 'columns', 'offset']);
const ALL_PERMISSIONS = ['create', 'read', 'update', 'delete', 'admin'];

export const IDS = {
	userA: 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa',
	userB: 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb',
	homeA: 'a0a0a0a0-1111-4111-8111-a0a0a0a0a0a0',
	homeB: 'b0b0b0b0-2222-4222-8222-b0b0b0b0b0b0',
	team: 'c0c0c0c0-3333-4333-8333-c0c0c0c0c0c0',
	privateA: 'a1a1a1a1-1111-4111-8111-a1a1a1a1a1a1',
	sharedA: 'a2a2a2a2-1111-4111-8111-a2a2a2a2a2a2',
	memoA: 'a3a3a3a3-1111-4111-8111-a3a3a3a3a3a3',
	sharedMemoA: 'a4a4a4a4-1111-4111-8111-a4a4a4a4a4a4',
	pageB: 'b1b1b1b1-2222-4222-8222-b1b1b1b1b1b1',
	missing: 'dddddddd-4444-4444-8444-dddddddddddd',
};
export const SECRET = 'A-SECRET-7f3c';

function jsonResponse(value, status = 200, headers = {}) {
	return new Response(value === undefined ? null : JSON.stringify(value), { status, headers: { 'content-type': 'application/json', ...headers } });
}

function sameText(value, text) {
	return value != null && String(value).toLowerCase() === String(text).toLowerCase();
}

/**
 * The value of a column for a filter. moderation_state has DEFAULT 'visible':
 * a row that does not carry it (written before the migration) is visible.
 */
function columnValue(row, key) {
	if (key === 'moderation_state' && row[key] === undefined) return 'visible';
	return row[key];
}

function matchesFilter(row, key, expr) {
	if (key === 'search_doc' && expr.startsWith('wfts(english).')) {
		const needle = expr.slice('wfts(english).'.length).replaceAll('"', '').toLowerCase();
		return `${row.title ?? ''} ${JSON.stringify(row.content ?? [])}`.toLowerCase().includes(needle);
	}
	if (expr === 'is.null') return row[key] == null;
	if (expr === 'not.is.null') return row[key] != null;
	// ilike: case-insensitive; PostgREST writes the wildcard as * (SQL %), a literal otherwise.
	if (expr.startsWith('ilike.')) {
		const pattern = expr.slice(6).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*').replaceAll('%', '.*');
		return new RegExp(`^${pattern}$`, 'i').test(String(row[key] ?? ''));
	}
	if (expr.startsWith('eq.')) return sameText(columnValue(row, key), expr.slice(3));
	if (expr.startsWith('neq.')) return !sameText(columnValue(row, key), expr.slice(4));
	if (expr.startsWith('gt.')) return String(row[key] ?? '').toLowerCase() > expr.slice(3).toLowerCase();
	if (expr.startsWith('gte.')) return String(row[key] ?? '').toLowerCase() >= expr.slice(4).toLowerCase();
	if (expr.startsWith('lt.')) return String(row[key] ?? '').toLowerCase() < expr.slice(3).toLowerCase();
	if (expr.startsWith('lte.')) return String(row[key] ?? '').toLowerCase() <= expr.slice(4).toLowerCase();
	if (expr.startsWith('in.(') && expr.endsWith(')')) {
		// The bridge quotes the ids of its `in` lists (inFilter), so the quotes come off here.
		return expr.slice(4, -1).split(',').map((item) => item.replace(/^"(.*)"$/, '$1')).some((item) => sameText(row[key], item));
	}
	// A PostgREST `or=(a.eq.b,and(c.eq.d,e.eq.f))` group: the row matches when ANY
	// top-level clause does. Commas inside `and(...)` belong to that clause, not the or.
	if (key === 'or' && expr.startsWith('(') && expr.endsWith(')')) {
		const inner = expr.slice(1, -1);
		const clauses = [];
		let depth = 0;
		let start = 0;
		for (let index = 0; index < inner.length; index += 1) {
			const char = inner[index];
			if (char === '(') depth += 1;
			else if (char === ')') depth -= 1;
			else if (char === ',' && depth === 0) {
				clauses.push(inner.slice(start, index));
				start = index + 1;
			}
		}
		clauses.push(inner.slice(start));
		return clauses.some((clause) => {
			const and = /^and\((.*)\)$/.exec(clause);
			const parts = and ? and[1].split(',') : [clause];
			return parts.every((part) => {
				const [column, ...rest] = part.split('.');
				return matchesFilter(row, column, rest.join('.'));
			});
		});
	}
	if (expr.startsWith('not.in.(') && expr.endsWith(')')) {
		return !expr.slice(8, -1).split(',').map((item) => item.replace(/^"(.*)"$/, '$1')).some((item) => sameText(row[key], item));
	}
	throw new Error(`postgrest mock: unsupported filter ${key}=${expr}`);
}

function matchingRows(rows, params) {
	return rows.filter((row) => [...params].every(([key, expr]) => RESERVED_PARAMS.has(key) || matchesFilter(row, key, expr)));
}

function project(row, select) {
	if (!select || select === '*') return { ...row };
	return Object.fromEntries(select.split(',').filter((key) => Object.hasOwn(row, key)).map((key) => [key, row[key]]));
}

/** JSON with every object's keys sorted: two contents that differ only in key order are the same content. */
function canonical(value) {
	if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
	if (value && typeof value === 'object') return `{${Object.keys(value).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
	return JSON.stringify(value ?? null);
}

function readRows(rows, params) {
	const found = matchingRows(rows, params).map((row) => project(row, params.get('select')));
	// `id.asc` (a keyset scan) sorts by id before the limit; the comparison is the raw
	// string order `gt.` uses, so the cursor and the page order agree the way Postgres' uuid
	// order does. Every other `order` stays ignored, as before.
	const orderKey = { 'id.asc': 'id', 'user_id.asc': 'user_id' }[params.get('order')];
	const byKey = (key) => (left, right) => String(left[key]).toLowerCase() < String(right[key]).toLowerCase() ? -1 : String(left[key]).toLowerCase() > String(right[key]).toLowerCase() ? 1 : 0;
	let ordered = found;
	if (orderKey) ordered = [...found].sort(byKey(orderKey));
	if (params.get('order') === 'updated_at.desc,id.asc') ordered = [...found].sort((left, right) => newestFirst(left, right) || byKey('id')(left, right));
	return params.has('limit') ? ordered.slice(0, Number(params.get('limit'))) : ordered;
}

/** `updated_at DESC` as Postgres orders it: nulls first, equal stamps left to the next key. */
function newestFirst(left, right) {
	const leftStamp = left.updated_at ?? null;
	const rightStamp = right.updated_at ?? null;
	if (leftStamp === rightStamp) return 0;
	if (leftStamp === null) return -1;
	if (rightStamp === null) return 1;
	return String(leftStamp) > String(rightStamp) ? -1 : 1;
}

// The unique key a plain insert collides on when it names no on_conflict (real PostgREST
// answers 409 / 23505 from the table's unique index). A table whose index is PARTIAL only
// collides on rows the predicate accepts.
const UNIQUE_KEYS = {
	osionos_object_databases: 'owner_id,db_key',
	osionos_page_access_requests: 'page_id,requester_id',
	osionos_app_approvals: 'scope_kind,scope_id,app_id',
};
const UNIQUE_WHEN = {
	osionos_page_access_requests: (row) => row.status === 'pending',
};

function upsertRows(rows, body, params, prefer, tableName) {
	const conflictKeys = (params.get('on_conflict') ?? UNIQUE_KEYS[tableName] ?? 'id').split(',');
	const inUnique = UNIQUE_WHEN[tableName] ?? (() => true);
	const written = [];
	for (const item of Array.isArray(body) ? body : [body]) {
		const row = { id: randomUUID(), ...item };
		const existing = rows.find((candidate) => inUnique(candidate) && conflictKeys.every((key) => sameText(candidate[key], row[key])));
		if (existing && prefer.includes('ignore-duplicates')) continue;
		if (existing && !prefer.includes('merge-duplicates')) return null;
		if (existing) Object.assign(existing, item);
		else rows.push(row);
		written.push(existing ?? row);
	}
	return written;
}

function writeRows(rows, method, params, body, prefer, tableName) {
	if (method === 'POST') return upsertRows(rows, body, params, prefer, tableName);
	const hits = matchingRows(rows, params);
	if (method === 'PATCH') {
		hits.forEach((row) => {
			const before = row.content;
			Object.assign(row, body);
			// The content-scoped version bump the migration's trigger does: a row that
			// carries a version and whose content changed moves one step forward. A row
			// without the column is left alone (the column may not be there yet).
			if (Object.hasOwn(row, 'version') && canonical(before) !== canonical(row.content)) row.version = Number(row.version) + 1;
		});
	}
	if (method === 'DELETE') hits.forEach((row) => rows.splice(rows.indexOf(row), 1));
	return hits;
}

function workspaceRpc(body) {
	return (body.p_workspace_ids ?? []).map((workspaceId) => ({
		workspace_id: workspaceId, owner_id: body.p_user_id, workspace_name: 'Home', workspace_slug: 'home',
		workspace_settings: { plan: 'Bridge' }, workspace_role: 'owner', permissions: ALL_PERMISSIONS,
	}));
}

/**
 * `realWorkspaceRpc`: the function answers from the seeded osionos_workspace_members rows —
 * one entry per requested id the user is a member of, so a workspace the token lists but
 * nobody is a member of stays empty and a viewer stays a viewer.
 */
function workspaceMemberRpc(body, table) {
	const members = table('osionos_workspace_members');
	return (body.p_workspace_ids ?? [])
		.map((workspaceId) => members.find((member) => sameText(member.user_id, body.p_user_id) && sameText(member.workspace_id, workspaceId)))
		.filter((member) => member !== undefined)
		.map((member) => ({
			workspace_id: member.workspace_id, owner_id: body.p_user_id, workspace_name: 'Home', workspace_slug: 'home',
			workspace_settings: { plan: 'Bridge' }, workspace_role: member.role, permissions: member.permissions,
		}));
}

/**
 * public.osionos_workspace_transfer_ownership: validated first, then the owner_id and both
 * member rows move in one synchronous step, so a reader never sees two owners or none.
 * Returns false (nothing written) when the preconditions fail, like the SQL function.
 */
function transferOwnershipRpc(body, { table }) {
	const members = table('osionos_workspace_members');
	const inWorkspace = (userId) => members.find((row) => sameText(row.workspace_id, body.p_workspace) && sameText(row.user_id, userId));
	const workspace = table('osionos_workspaces').find((row) => sameText(row.id, body.p_workspace));
	const target = inWorkspace(body.p_to);
	if (!workspace || !sameText(workspace.owner_id, body.p_from) || workspace.pending_delete_at || !target) return false;
	const previous = inWorkspace(body.p_from);
	if (previous) previous.role = 'admin';
	else members.push({ workspace_id: body.p_workspace, user_id: body.p_from, role: 'admin', permissions: ALL_PERMISSIONS });
	Object.assign(target, { role: 'owner', permissions: ALL_PERMISSIONS });
	workspace.owner_id = body.p_to;
	return true;
}

/**
 * public.osionos_workspace_mark_delete: the owner check, the last-live-workspace count and the
 * mark are one synchronous step, as the SQL function does them under its row locks.
 */
function markDeleteRpc(body, { table }) {
	const workspaces = table('osionos_workspaces');
	const target = workspaces.find((row) => sameText(row.id, body.p_workspace));
	if (!target || !sameText(target.owner_id, body.p_owner)) return 'not_owner';
	if (target.pending_delete_at && Date.parse(target.delete_after) > Date.parse(body.p_now)) return 'already_pending';
	const others = workspaces.filter((row) => sameText(row.owner_id, body.p_owner) && !sameText(row.id, body.p_workspace) && !row.pending_delete_at);
	if (others.length < 1) return 'last_workspace';
	Object.assign(target, { pending_delete_at: body.p_now, delete_after: body.p_after });
	return 'marked';
}

/** seed: { table: rows[] }, records: { 'dbId/table': rows[] }, failWhen(call) → { status, body } | null. */
export function createPostgrestMock(seed = {}, { records = {}, failWhen = () => null, realWorkspaceRpc = false, rpc = {} } = {}) {
	const tables = new Map(Object.entries(seed).map(([name, rows]) => [name, rows.map((row) => structuredClone(row))]));
	const table = (name) => tables.get(name) ?? tables.set(name, []).get(name);
	// The FKs of osionos_workspace_members / osionos_pages guarantee their workspace exists, so a
	// seed that names a workspace without a row gets one; a seeded workspace row is left as is.
	for (const name of ['osionos_workspace_members', 'osionos_pages']) {
		for (const row of table(name)) {
			if (row.workspace_id && !table('osionos_workspaces').some((workspace) => sameText(workspace.id, row.workspace_id))) table('osionos_workspaces').push({ id: row.workspace_id });
		}
	}
	const calls = [];
	const stubErrors = [];
	const outbound = [];
	async function fetchImpl(url, init = {}) {
		const parsed = new URL(String(url));
		const method = init.method ?? 'GET';
		const body = init.body ? JSON.parse(init.body) : undefined;
		if (parsed.origin === QUERY_ROUTER_URL) {
			const [, dbId, , tableName] = parsed.pathname.split('/');
			const [[column, value]] = Object.entries(body.filter);
			return jsonResponse((records[`${dbId}/${tableName}`] ?? []).filter((row) => sameText(row[column], value)));
		}
		if (parsed.origin !== BAAS_URL) {
			outbound.push(String(url));
			return jsonResponse({ message: 'outbound calls are not served by the mock' }, 503);
		}
		const name = parsed.pathname.replace('/rest/v1/', '');
		const prefer = String(init.headers?.Prefer ?? '');
		const call = { method, table: name, params: parsed.searchParams, body, prefer, headers: init.headers ?? {} };
		calls.push(call);
		const failure = failWhen(call);
		if (failure) return jsonResponse(failure.body, failure.status, failure.headers);
		if (name === 'rpc/osionos_bridge_list_workspaces') {
			return jsonResponse(realWorkspaceRpc ? workspaceMemberRpc(body, table) : workspaceRpc(body));
		}
		// The feed counts function (P0-5a): the four numbers a post card shows.
		if (name === 'rpc/osionos_feed_page_counts') {
			const pageId = body?.p_page_id;
			const viewer = body?.p_viewer;
			const likes = table('osionos_feed_likes').filter((row) => row.page_id === pageId);
			return jsonResponse([{
				likes: likes.length,
				liked_by_viewer: likes.some((row) => row.user_id === viewer),
				comments: table('osionos_feed_comments').filter((row) => row.page_id === pageId).length,
				shares: table('osionos_feed_shares').filter((row) => row.page_id === pageId).length,
			}]);
		}
		// A registered RPC answers with its own body (the append function returns
		// table(version bigint, content jsonb)); an unregistered one keeps the row path.
		// The two edge reads are always registered: a test that seeds no link must
		// still get an empty answer, not a table named after the RPC.
		const rpcs = { osionos_workspace_transfer_ownership: transferOwnershipRpc, osionos_workspace_mark_delete: markDeleteRpc, ...EDGE_RPCS, ...rpc };
		if (method === 'POST' && Object.hasOwn(rpcs, name.slice(4))) {
			return jsonResponse(rpcs[name.slice(4)](body, { table }), 200);
		}
		if (method === 'GET' && isEmbedRead(parsed.searchParams)) {
			try {
				return jsonResponse(readEmbed(name, parsed.searchParams, table));
			} catch (error) {
				stubErrors.push(error.message);
				throw error;
			}
		}
		if (method === 'GET') {
			const rows = readRows(table(name), parsed.searchParams);
			// PostgREST answers Content-Range `first-last/total` (or `*/0`) when asked for count=exact; the total
			// ignores `limit`, so it is counted with the limit lifted.
			const counted = new URLSearchParams([...parsed.searchParams].filter(([key]) => key !== 'limit' && key !== 'offset'));
			const total = matchingRows(table(name), counted).length;
			const range = rows.length === 0 ? '*/0' : `0-${rows.length - 1}/${total}`;
			return jsonResponse(rows, 200, prefer.includes('count=exact') ? { 'content-range': range } : {});
		}
		const written = writeRows(table(name), method, parsed.searchParams, body, prefer, name);
		if (!written) return jsonResponse({ code: '23505', message: 'duplicate key' }, 409);
		// A PATCH answers with the columns its select names (PostgREST projects the
		// written rows), so `select=version` really answers [{"version":n}] — and a
		// write that matched no row answers [].
		const answered = method === 'PATCH' ? written.map((row) => project(row, parsed.searchParams.get('select'))) : written;
		return prefer.includes('return=representation') ? jsonResponse(answered, method === 'POST' ? 201 : 200) : new Response(null, { status: 204 });
	}
	return { fetchImpl, calls, outbound, stubErrors, rows: table, page: (id) => table('osionos_pages').find((row) => row.id === id) };
}

// Revocation enforcement is off unless a test asks for it ({ sessionCutoffs: 'on' }): with it on, every
// request answers 503 until the poller's first load, which unrelated route tests must not wait for.
// The session rows and the per-session revocations are off for the same reason: with them on, every
// request answers 503 until the tracker has loaded public.osionos_sessions.
// The administrator list is set explicitly: with it unset the bridge has no account administrator
// and says so at start-up, which the boot-line test counts.
export function harnessConfig({ sessionCutoffs = 'off', sessionRecords = 'off', env = {} } = {}) {
	return configFromEnv({
		OSIONOS_SESSION_CUTOFFS: sessionCutoffs,
		OSIONOS_SESSION_RECORDS: sessionRecords,
		OSIONOS_APP_URL: 'http://localhost:3001',
		OSIONOS_BRIDGE_SHARED_SECRET: 'test-bridge-secret-that-is-long-enough',
		OSIONOS_APP_SESSION_SECRET: 'test-app-session-secret-that-is-long-enough',
		OSIONOS_BAAS_URL: BAAS_URL,
		KONG_SERVICE_API_KEY: 'service-role-test-key',
		OSIONOS_QUERY_ROUTER_URL: QUERY_ROUTER_URL,
		OSIONOS_BAAS_API_KEY: 'tenant-test-key',
		OSIONOS_ADMIN_EMAILS: 'admin@example.test',
		...env,
	});
}

/**
 * JSON request headers carrying an app session for `userId`, whose private workspace is
 * `homeWorkspaceId`; `memberWorkspaceIds` ride along in the token as shared workspaces.
 * `isAdmin` mints the token WITH the administrator claim — the claim alone is not a
 * permission (the console re-reads the row), but a console needs a token that claims it.
 */
export function sessionHeaders(config, userId, homeWorkspaceId, memberWorkspaceIds = [], isAdmin = false) {
	const payload = validateBridgePayload({ provider: 'prismatica', subject: userId, email: 'member@example.com', name: 'Member', jti: randomUUID() });
	const persisted = { workspaceId: homeWorkspaceId, workspaceName: 'Home', workspaceSlug: 'home' };
	const session = createUserSession(payload, config, persisted, Date.now(), memberWorkspaceIds.map((id) => ({ _id: id, role: 'member' })), isAdmin);
	return { authorization: `Bearer ${session.session.accessToken}`, 'content-type': 'application/json' };
}

// The moderation retraction poller (#72) reads the audit table on listen; the request tests
// here count database calls, so it stays off unless a test asks for it.
export async function withBridge(config, fetchImpl, run, serverOptions = {}) {
	const server = createBridgeServer({ config, fetchImpl, moderationRetract: false, ...serverOptions });
	await new Promise((done) => server.listen(0, '127.0.0.1', done));
	try {
		return await run(`http://127.0.0.1:${server.address().port}`);
	} finally {
		await new Promise((done) => server.close(done));
	}
}

/** One HTTP call against the running bridge: status, raw text (to assert what it never contains) and parsed body. */
export async function send(base, path, headers, init = {}) {
	const response = await fetch(`${base}${path}`, { headers, ...init });
	const text = await response.text();
	return { status: response.status, text, body: text ? JSON.parse(text) : null };
}

export const post = (body) => ({ method: 'POST', body: JSON.stringify(body) });
export const patch = (body) => ({ method: 'PATCH', body: JSON.stringify(body) });

export function teamPage(id, ownerId, visibility, title, text) {
	return {
		id, workspace_id: IDS.team, owner_id: ownerId, visibility, title, collaborators: [], properties: [],
		parent_page_id: null, archived_at: null, content: [{ id: `${id}-b1`, type: 'paragraph', content: text }],
		created_at: '2026-10-01T00:00:00.000Z', updated_at: '2026-10-01T00:00:00.000Z',
	};
}

/** A owns the team workspace; B is a member with `memberRole` (viewer = read only, editor = read/create/update). */
export function teamWorld({ memberRole = 'viewer' } = {}) {
	return {
		osionos_workspace_members: [
			{ workspace_id: IDS.team, user_id: IDS.userA, role: 'owner', permissions: ALL_PERMISSIONS },
			{ workspace_id: IDS.team, user_id: IDS.userB, role: memberRole, permissions: memberRole === 'viewer' ? ['read'] : ['create', 'read', 'update'] },
		],
		osionos_pages: [
			teamPage(IDS.privateA, IDS.userA, 'private', 'A private plan', `${SECRET} links to the B page`),
			teamPage(IDS.sharedA, IDS.userA, 'shared', 'Team notes', 'shared text that links to the B page'),
			teamPage(IDS.memoA, IDS.userA, 'private', 'A memo', `${SECRET} mentions B notes`),
			teamPage(IDS.sharedMemoA, IDS.userA, 'shared', 'Team memo', 'shared text mentions B notes'),
			teamPage(IDS.pageB, IDS.userB, 'private', 'B notes', 'B own text'),
		],
		osionos_page_links: [
			{ source_page_id: IDS.privateA, target_page_id: IDS.pageB, workspace_id: IDS.team },
			{ source_page_id: IDS.sharedA, target_page_id: IDS.pageB, workspace_id: IDS.team },
		],
	};
}
