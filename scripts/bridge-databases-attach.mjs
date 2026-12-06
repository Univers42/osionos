/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-databases-attach.mjs                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * H6: a workspace attaches its own database (ADR 0089, ruling RM17–RM21). Dark behind
 * OSIONOS_H6_ATTACH=1; unset, every route below answers 404 and rollback is that flag.
 *
 *   POST   /api/databases                            owner/admin {workspaceId, engine, name, dsn}
 *   POST   /api/databases/:id/test                   owner/admin of the linked workspace
 *   DELETE /api/databases/:id                        owner/admin of the linked workspace
 *   GET    /api/databases?plane=external&workspaceId owner/admin; ids, engines, names, never a DSN
 *
 * The DSN goes once to the control plane, which seals it; the bridge keeps the db id in
 * osionos_workspace_databases and nothing else. The workspace link is the ownership check:
 * an id not linked to a workspace the caller administers is 404, as is a linked id the
 * control plane does not list as `plane: external` (an internal mount is never H6's to
 * probe or delete; until G2 adds the column every id is refused, which is fail-closed).
 * The plain GET /api/databases and the existing per-database routes stay with bridge-api.mjs;
 * with the flag on, those routes first spend a per-user query token (RM20).
 */

import { accountError, callerSession, clientMetaOf, noContent, readBody, respondWithError } from './bridge-account-sudo.mjs';
import { assertPublicTarget } from './bridge-egress-guard.mjs';
import { writeAudit } from './bridge-guard.mjs';
import { takeToken } from './bridge-ratelimit.mjs';
import { createPlane2Client, PROBE_TIMEOUT_MS, probeBound } from './bridge-databases-plane2.mjs';
import { requireWorkspaceAdmin, rest, sendJson, UUID_REGEX } from './bridge-social-core.mjs';

export { PROBE_TIMEOUT_MS, probeBound };

export const h6AttachEnabled = (env) => env?.OSIONOS_H6_ATTACH === '1';

// The engines grobase registers that the external plane may dial (ruling D5); mongodb,
// sqlite and http exist upstream and are refused here.
export const H6_ENGINES = Object.freeze(['postgresql', 'cockroachdb', 'mysql', 'mariadb', 'mssql', 'redis', 'dynamodb']);
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const BODY_LIMIT = 4096;
const DSN_LIMIT = 2048;
const NAME_LIMIT = 80;
const HOUR = 3600;
const LIMITS = {
	attach: { user: { capacity: 10, refillPerSec: 10 / HOUR }, workspace: { capacity: 30, refillPerSec: 30 / HOUR } },
	manage: { user: { capacity: 20, refillPerSec: 20 / 600 }, workspace: { capacity: 60, refillPerSec: 60 / 600 } },
};
const QUERY_LIMIT = { capacity: 120, refillPerSec: 2 };
const QUERY_ROUTE = /^\/api\/databases\/[^/]+\/(?:tables\/.+|sql-ro|schema|schema\/ddl|probe|descriptor)$/;
const ITEM_ROUTE = /^\/api\/databases\/([^/]+)(\/test)?$/;

const notFound = () => accountError(404, 'not_found', 'Database not found.');
const invalid = (message) => accountError(400, 'invalid_request', message);

/** One token from the user's and the workspace's buckets; the shared store down is a 503. */
async function spend(kind, userId, workspaceId) {
	const limits = LIMITS[kind];
	try {
		await takeToken(`h6:${kind}:user:${userId}`, { ...limits.user, retainMs: HOUR * 1000, whenStoreDown: 'refuse' });
		await takeToken(`h6:${kind}:ws:${workspaceId}`, { ...limits.workspace, retainMs: HOUR * 1000, whenStoreDown: 'refuse' });
	} catch (error) {
		if (error?.status === 429) throw accountError(429, 'rate_limited', 'Too many requests, retry later.', { retryAfterSeconds: error.retryAfterSec });
		throw accountError(503, 'rate_limit_unavailable', 'The rate limiter is unavailable, retry later.');
	}
}

/**
 * HC47: the shared egress guard, advisory. The control plane and plane 2's firewall are the
 * enforcement; this only spares an obvious private target the round trip.
 * Caveat: a DSN that does not parse as a URL (an ADO `Server=…;` string, a dynamodb region)
 * is not checked at all, and a public name that resolves to a private address passes,
 * because no DNS is done here. Both are refused downstream (RM8), never here.
 */
function adviseDestination(dsn) {
	let host = '';
	try { host = new URL(dsn).hostname; } catch { return; }
	if (!host) return;
	try {
		assertPublicTarget(`https://${host}/`, { schemes: ['https:'], ports: null });
	} catch {
		throw accountError(422, 'destination_refused', 'This destination is private or local and will be refused.');
	}
}

function attachInput(body) {
	const engine = typeof body?.engine === 'string' ? body.engine : '';
	if (!H6_ENGINES.includes(engine)) throw accountError(400, 'engine_not_allowed', 'This engine cannot be attached.');
	const name = typeof body?.name === 'string' ? body.name.trim() : '';
	if (!name || name.length > NAME_LIMIT) throw invalid(`The name must be 1 to ${NAME_LIMIT} characters.`);
	const dsn = typeof body?.dsn === 'string' ? body.dsn.trim() : '';
	if (!dsn || dsn.length > DSN_LIMIT) throw invalid(`The connection string must be 1 to ${DSN_LIMIT} characters.`);
	if (engine === 'redis' && !/^rediss?:\/\//.test(dsn)) throw invalid('A Redis connection string starts with redis:// or rediss://.');
	return { engine, name, dsn };
}

/** The workspace the caller administers that links `id`; anything else is the same 404. */
async function linkedWorkspace(ctx, session, id) {
	const rows = await rest(ctx.config, ctx.fetchImpl, `osionos_workspace_databases?db_id=eq.${id}&select=workspace_id&limit=5`);
	for (const row of Array.isArray(rows) ? rows : []) {
		try {
			await requireWorkspaceAdmin(ctx.config, ctx.fetchImpl, session.userId, row.workspace_id);
			return row.workspace_id;
		} catch (error) {
			if (error?.status !== 404 && error?.status !== 403) throw error;
		}
	}
	throw notFound();
}

async function externalEntry(ctx, id) {
	const entry = (await ctx.plane2.list()).find((row) => row?.id === id);
	if (entry?.plane !== 'external') throw notFound();
	return entry;
}

async function attach(ctx, session, request, response) {
	const body = await readBody(request, BODY_LIMIT);
	const workspaceId = typeof body?.workspaceId === 'string' ? body.workspaceId.toLowerCase() : '';
	if (!UUID_REGEX.test(workspaceId)) throw invalid('workspaceId must be a UUID.');
	await requireWorkspaceAdmin(ctx.config, ctx.fetchImpl, session.userId, workspaceId);
	await spend('attach', session.userId, workspaceId);
	const input = attachInput(body);
	adviseDestination(input.dsn);
	await writeAudit(ctx.pg, { session, meta: clientMetaOf(request, ctx.config), eventType: 'h6.database.attach', details: { workspaceId, engine: input.engine } });
	const created = await ctx.plane2.register(input);
	if (!ID.test(String(created?.id ?? ''))) throw accountError(502, 'upstream_failed', 'The database service answered without an id.');
	try {
		await rest(ctx.config, ctx.fetchImpl, 'osionos_workspace_databases', { method: 'POST', body: { workspace_id: workspaceId, db_id: created.id, engine: input.engine, label: input.name }, prefer: 'return=minimal' });
	} catch {
		await ctx.plane2.remove(created.id).catch(() => {});
		throw accountError(503, 'link_unavailable', 'The database could not be linked to the workspace; nothing was kept.');
	}
	return sendJson(response, 201, { id: created.id, engine: input.engine, name: input.name, revision: created.revision ?? null, plane: 'external' }, ctx.config);
}

async function manage(ctx, session, request, response, { id, isTest }) {
	if (!ID.test(id)) throw notFound();
	const workspaceId = await linkedWorkspace(ctx, session, id);
	await spend('manage', session.userId, workspaceId);
	await externalEntry(ctx, id);
	const meta = clientMetaOf(request, ctx.config);
	await writeAudit(ctx.pg, { session, meta, eventType: isTest ? 'h6.database.test' : 'h6.database.detach', details: { workspaceId, databaseId: id } });
	if (isTest) return sendJson(response, 200, await ctx.plane2.probe(id), ctx.config);
	await ctx.plane2.remove(id);
	await rest(ctx.config, ctx.fetchImpl, `osionos_workspace_databases?workspace_id=eq.${workspaceId}&db_id=eq.${id}`, { method: 'DELETE' });
	return noContent(response, ctx.config);
}

async function list(ctx, session, url, response) {
	const workspaceId = String(url.searchParams.get('workspaceId') ?? '').toLowerCase();
	if (!UUID_REGEX.test(workspaceId)) throw invalid('workspaceId must be a UUID.');
	await requireWorkspaceAdmin(ctx.config, ctx.fetchImpl, session.userId, workspaceId);
	const links = await rest(ctx.config, ctx.fetchImpl, `osionos_workspace_databases?workspace_id=eq.${workspaceId}&select=db_id`);
	const linked = new Set((Array.isArray(links) ? links : []).map((row) => row.db_id));
	const databases = (await ctx.plane2.list())
		.filter((row) => row?.plane === 'external' && linked.has(row.id))
		.map((row) => ({ id: String(row.id), engine: String(row.engine ?? ''), name: String(row.name ?? ''), createdAt: row.created_at ?? null }));
	return sendJson(response, 200, { databases }, ctx.config);
}

/** The H6 route this request names, or null when it belongs to someone else. */
function routeOf(url, method) {
	if (url.pathname === '/api/databases') {
		if (method === 'POST') return { kind: 'attach' };
		if (method === 'GET' && url.searchParams.get('plane') === 'external') return { kind: 'list' };
		return null;
	}
	const match = ITEM_ROUTE.exec(url.pathname);
	if (!match) return null;
	if (match[2] && method === 'POST') return { kind: 'manage', id: decodeURIComponent(match[1]), isTest: true };
	if (!match[2] && method === 'DELETE') return { kind: 'manage', id: decodeURIComponent(match[1]), isTest: false };
	return null;
}

/** RM20 on the read routes: a per-user cap, then the existing handler serves the request. */
async function capQuery(ctx, request, response) {
	let session;
	try { session = callerSession(request, ctx.config, ctx.verifySession); } catch { return false; }
	try {
		await takeToken(`h6:query:user:${session.userId}`, QUERY_LIMIT);
		return false;
	} catch (error) {
		respondWithError(response, accountError(429, 'rate_limited', 'Too many requests, retry later.', { retryAfterSeconds: error?.retryAfterSec ?? 1 }), ctx.config);
		return true;
	}
}

export function createDatabaseAttachRoutes({ config, pg, verifySession, env = process.env, fetchImpl = fetch, probeTimeoutMs }) {
	const ctx = { config, pg, verifySession, fetchImpl, plane2: createPlane2Client({ config, env, fetchImpl, probeTimeoutMs }) };
	const enabled = h6AttachEnabled(env);
	return async function handleDatabaseAttach(url, request, response) {
		const method = request.method ?? 'GET';
		const route = routeOf(url, method);
		if (!route) return enabled && QUERY_ROUTE.test(url.pathname) ? capQuery(ctx, request, response) : false;
		try {
			if (!enabled) throw notFound();
			const session = callerSession(request, config, verifySession);
			if (!ctx.plane2.configured) throw accountError(503, 'h6_unconfigured', 'Attaching databases is not configured on this server.');
			if (route.kind === 'attach') return await attach(ctx, session, request, response);
			if (route.kind === 'list') return await list(ctx, session, url, response);
			return await manage(ctx, session, request, response, route);
		} catch (error) {
			return respondWithError(response, error, config);
		}
	};
}
