/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-app-approvals.mjs                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * A workspace says yes or no to the apps its members bring (asap#281, ruling apps-os AO47-AO56).
 *
 *   GET    /api/workspaces/:id/apps                    any member: what is approved; the owner and
 *                                                      admins: the whole queue. Keyset paged.
 *   POST   /api/workspaces/:id/apps          { appId } a member shares one of their own apps: pending
 *   GET    /api/workspaces/:id/apps/:appId             one app, by the same rule as the list
 *   GET    /api/workspaces/:id/apps/:appId/launch      the address to open, for an approved app only
 *   POST   /api/workspaces/:id/apps/:appId/decision    { decision: "approve" | "refuse" }, deciders only
 *   DELETE /api/workspaces/:id/apps/:appId             the sharer or a decider takes it back out
 *
 * Who may do what is one table, in bridge-app-approval-rules.mjs. Someone who is not a member is
 * answered 404 on every route, like a workspace that does not exist.
 *
 * An approval is for an address, not for an app: the row keeps a digest of the address list that
 * was approved, and an app whose address has changed since reads as pending again for everyone,
 * whatever the stored state says (AO52). No write path has to remember to reset anything for
 * members to stop being sent to the new address; the two paths that write an app row still call
 * resetApprovalsOnAddressChange, so the stored row and the audit trail say it too.
 *
 * Every request, decision and removal is audited before it is written, refusals included (AO56).
 *
 * Off unless OSIONOS_APP_APPROVALS=1: unset, every route answers 404 and the table
 * (models/osionos-workspace-app-approvals-migration.sql in asap) need not exist. Rollback is
 * that flag.
 */

import { createHash } from 'node:crypto';

import { sendJson } from './bridge-social-core.mjs';
import { accountError, callerSession, clientMetaOf, readBody, respondWithError } from './bridge-account-sudo.mjs';
import { writeAudit } from './bridge-guard.mjs';
import { decodeCursor, inFilter, keyset, pageOf } from './bridge-paging.mjs';
import { MARKETPLACE_WORKSPACE_ID } from './bridge-page-read.mjs';
import { appAddressChanged, appAddressKey, isCustomAppProperties, normalizeAppAddress } from './bridge-custom-app-rules.mjs';
import { APPROVAL_STATES, approvalAccess, decidedState, visibleStates, workspaceRoleOf } from './bridge-app-approval-rules.mjs';

const ROUTE = /^\/api\/workspaces\/([0-9a-f-]{36})\/apps(?:\/([0-9a-f-]{36})(\/decision|\/launch)?)?$/i;
const TABLE = 'osionos_app_approvals';
const PAGE_MAX = 100;
// Newest request first; app_id breaks ties so a page boundary never repeats or drops a row.
const ORDER = [['created_at', 'desc'], ['app_id', 'asc']];
const COLUMNS = 'app_id,state,requested_by,decided_by,approved_address_digest,created_at,decided_at';
const APP_COLUMNS = 'id,title,icon,owner_id,properties';
const PENDING = { state: 'pending', decided_by: null, decided_at: null, approved_address_digest: null };

export const appApprovalsEnabled = (env) => env?.OSIONOS_APP_APPROVALS === '1';

const first = (rows) => (Array.isArray(rows) ? rows[0] ?? null : null);
const same = (left, right) => String(left).toLowerCase() === String(right).toLowerCase();
const notFound = (what) => accountError(404, `${what}_not_found`, `${what === 'app' ? 'App' : 'Workspace'} not found.`);
const inScope = (workspaceId) => `scope_kind=eq.workspace&scope_id=eq.${workspaceId}`;

/** The digest an approval is given for: the app's ordered addresses, health paths included. */
export function addressDigest(properties) {
	return createHash('sha256').update(appAddressKey(properties)).digest('hex');
}

/** The state a row has for a reader: an approval of an address the app no longer has is pending. */
export function effectiveState(row, app) {
	if (row.state === 'approved' && row.approved_address_digest !== addressDigest(app.properties)) return 'pending';
	return row.state;
}

// The workspace row names the owner, the member row everyone else; neither is a stranger's to learn of.
async function loadRole(service, userId, workspaceId) {
	const workspace = first(await service.get(`osionos_workspaces?id=eq.${workspaceId}&select=id,owner_id&limit=1`));
	const membership = workspace && first(await service.get(`osionos_workspace_members?workspace_id=eq.${workspaceId}&user_id=eq.${userId}&select=role&limit=1`));
	const role = workspaceRoleOf(workspace, membership, userId);
	if (!role) throw notFound('workspace');
	return role;
}

// Only a live private app can be in a workspace: a published catalogue app needs no approval row.
// The marketplace workspace is where the address rule is enforced on every write; a page anywhere
// else that calls itself an app was never checked, and is not one here.
async function loadApps(service, appIds) {
	const apps = new Map();
	if (appIds.length === 0) return apps;
	const rows = await service.get(`osionos_pages?${inFilter('id', appIds)}&workspace_id=eq.${MARKETPLACE_WORKSPACE_ID}&archived_at=is.null&select=${APP_COLUMNS}`);
	for (const row of Array.isArray(rows) ? rows : []) if (isCustomAppProperties(row.properties)) apps.set(String(row.id).toLowerCase(), row);
	return apps;
}

async function loadShared(service, workspaceId, appId) {
	const row = first(await service.get(`${TABLE}?${inScope(workspaceId)}&app_id=eq.${appId}&select=${COLUMNS}&limit=1`));
	const app = row && (await loadApps(service, [appId])).get(appId.toLowerCase());
	if (!row || !app) throw notFound('app');
	return { row, app, state: effectiveState(row, app) };
}

function sharedView(row, app, state) {
	return {
		app: { _id: app.id, title: app.title, icon: app.icon ?? null, properties: app.properties },
		state,
		// The stored approval was for another address: the decider is told why it is back in the queue.
		addressChanged: state !== row.state,
		requestedBy: row.requested_by,
		decidedBy: state === row.state ? row.decided_by : null,
		requestedAt: row.created_at,
		decidedAt: state === row.state ? row.decided_at : null,
	};
}

// 403 and 404 come from the rule table alone, so a route can never answer more than it allows.
function requireAccess(role, state, action) {
	const status = approvalAccess(role, state, action);
	if (status === 404) throw notFound('app');
	if (status === 403) {
		const deciding = action === 'approve' || action === 'refuse';
		throw accountError(403, deciding ? 'forbidden' : 'app_not_approved', deciding ? 'Only the workspace owner or an admin may decide.' : 'This app is not approved in this workspace.');
	}
}

const audit = (ctx, session, request, eventType, details) => writeAudit(ctx.pg, { session, meta: clientMetaOf(request, ctx.config), eventType, details });

async function listShared(ctx, service, session, url, workspaceId, response) {
	const role = await loadRole(service, session.userId, workspaceId);
	const states = visibleStates(role);
	const rawCursor = url.searchParams.get('cursor');
	const cursor = rawCursor ? decodeCursor(rawCursor, ORDER.length) : undefined;
	const { query, take } = keyset({ order: ORDER, cursor, limit: url.searchParams.get('limit'), maxLimit: PAGE_MAX });
	const rows = await service.get(`${TABLE}?${inScope(workspaceId)}&state=in.(${states.join(',')})&select=${COLUMNS}&${query}`);
	const page = pageOf(Array.isArray(rows) ? rows : [], ORDER, take);
	const apps = await loadApps(service, page.items.map((row) => row.app_id));
	const shared = [];
	for (const row of page.items) {
		const app = apps.get(String(row.app_id).toLowerCase());
		if (!app) continue;
		const state = effectiveState(row, app);
		// An approval that no longer holds leaves a member's page short rather than show the app.
		if (states.includes(state)) shared.push(sharedView(row, app, state));
	}
	return ctx.reply(response, 200, { ok: true, apps: shared, nextCursor: page.nextCursor, canDecide: states.length === APPROVAL_STATES.length });
}

async function shareApp(ctx, service, session, request, workspaceId, response) {
	await loadRole(service, session.userId, workspaceId);
	const appId = String((await readBody(request))?.appId ?? '').toLowerCase();
	if (!/^[0-9a-f-]{36}$/.test(appId)) throw accountError(422, 'invalid_field', 'appId must be a UUID.');
	const app = (await loadApps(service, [appId])).get(appId);
	// Someone else's app reads as missing: a member cannot learn which ids are apps.
	if (!app || !same(app.owner_id, session.userId)) throw notFound('app');
	const existing = first(await service.get(`${TABLE}?${inScope(workspaceId)}&app_id=eq.${appId}&select=${COLUMNS}&limit=1`));
	if (existing && existing.state !== 'refused') return ctx.reply(response, 200, { ok: true, shared: sharedView(existing, app, effectiveState(existing, app)) });
	await audit(ctx, session, request, 'apps.approval.request', { workspaceId, appId, from: existing?.state ?? null, to: 'pending' });
	const write = existing
		? service.patch(`${TABLE}?${inScope(workspaceId)}&app_id=eq.${appId}&select=${COLUMNS}`, { ...PENDING, requested_by: session.userId }, { prefer: 'return=representation' })
		: service.post(TABLE, { scope_kind: 'workspace', scope_id: workspaceId, app_id: appId, requested_by: session.userId, ...PENDING }, { prefer: 'return=representation' });
	const row = first(await write);
	if (!row) throw accountError(502, 'app_not_shared', 'The app could not be shared.');
	return ctx.reply(response, existing ? 200 : 201, { ok: true, shared: sharedView(row, app, 'pending') });
}

async function readShared(ctx, service, session, workspaceId, appId, action, response) {
	const role = await loadRole(service, session.userId, workspaceId);
	const { row, app, state } = await loadShared(service, workspaceId, appId);
	requireAccess(role, state, action);
	if (action === 'detail') return ctx.reply(response, 200, { ok: true, shared: sharedView(row, app, state) });
	// The stored address is checked again on its way out: nothing but an accepted http(s) address is handed over to open.
	const address = normalizeAppAddress(String(app.properties.find((property) => property?.key === 'launchUrl')?.value ?? ''));
	if (!address.ok) throw accountError(409, 'app_address_refused', 'This app\'s address can no longer be opened.');
	return ctx.reply(response, 200, { ok: true, url: address.url });
}

async function decide(ctx, service, session, request, workspaceId, appId, response) {
	const role = await loadRole(service, session.userId, workspaceId);
	const decision = (await readBody(request))?.decision;
	if (decision !== 'approve' && decision !== 'refuse') throw accountError(422, 'invalid_field', 'decision must be "approve" or "refuse".');
	// A member who may not decide is told so before anything says whether the app is here.
	requireAccess(role, 'pending', decision);
	const { app, state } = await loadShared(service, workspaceId, appId);
	const to = decidedState(decision);
	await audit(ctx, session, request, 'apps.approval.decide', { workspaceId, appId, from: state, to });
	const digest = to === 'approved' ? addressDigest(app.properties) : null;
	const row = first(await service.patch(
		`${TABLE}?${inScope(workspaceId)}&app_id=eq.${appId}&select=${COLUMNS}`,
		{ state: to, decided_by: session.userId, decided_at: new Date().toISOString(), approved_address_digest: digest },
		{ prefer: 'return=representation' },
	));
	if (!row) throw notFound('app');
	return ctx.reply(response, 200, { ok: true, shared: sharedView(row, app, to) });
}

async function unshare(ctx, service, session, request, workspaceId, appId, response) {
	const role = await loadRole(service, session.userId, workspaceId);
	const row = first(await service.get(`${TABLE}?${inScope(workspaceId)}&app_id=eq.${appId}&select=${COLUMNS}&limit=1`));
	const mine = row && same(row.requested_by, session.userId);
	// Deciders see every row; anyone else only their own request, and otherwise nothing is here.
	if (!row || (!mine && approvalAccess(role, row.state, 'refuse') !== 200)) throw notFound('app');
	await audit(ctx, session, request, 'apps.approval.remove', { workspaceId, appId, from: row.state, to: null });
	await service.del(`${TABLE}?${inScope(workspaceId)}&app_id=eq.${appId}`, { prefer: 'return=minimal' });
	return ctx.reply(response, 200, { ok: true, removed: true });
}

/**
 * The stored half of AO52: an app whose address is about to change goes back to pending in every
 * scope that had approved it, one audit row per scope written first (AO56). Members already lose
 * the app through effectiveState; this makes the queue and the record say why. Called by the two
 * paths that write an app row, before they write: a change that cannot be audited is not made.
 * Answers how many approvals were reset.
 */
export async function resetApprovalsOnAddressChange({ pg, config, env = process.env }, { session, request, app, nextProperties }) {
	if (!appApprovalsEnabled(env) || !Array.isArray(nextProperties) || !isCustomAppProperties(app?.properties)) return 0;
	if (!appAddressChanged(app.properties, nextProperties)) return 0;
	const service = pg.asService();
	const found = await service.get(`${TABLE}?app_id=eq.${app.id}&state=eq.approved&select=scope_kind,scope_id`);
	const approved = Array.isArray(found) ? found : [];
	if (approved.length === 0) return 0;
	const meta = clientMetaOf(request, config);
	for (const row of approved) {
		await writeAudit(pg, { session, meta, eventType: 'apps.approval.reset', details: { scopeKind: row.scope_kind, scopeId: row.scope_id, appId: app.id, from: 'approved', to: 'pending', reason: 'address_changed' } });
	}
	await service.patch(`${TABLE}?app_id=eq.${app.id}&state=eq.approved`, PENDING, { prefer: 'return=minimal' });
	return approved.length;
}

function dispatch(ctx, service, session, request, url, match, response) {
	const [, workspace, app, tail] = match;
	const workspaceId = workspace.toLowerCase();
	const appId = app?.toLowerCase();
	const method = (request.method || 'GET').toUpperCase();
	const table = {
		'GET list': () => listShared(ctx, service, session, url, workspaceId, response),
		'POST list': () => shareApp(ctx, service, session, request, workspaceId, response),
		'GET one': () => readShared(ctx, service, session, workspaceId, appId, 'detail', response),
		'DELETE one': () => unshare(ctx, service, session, request, workspaceId, appId, response),
		'GET /launch': () => readShared(ctx, service, session, workspaceId, appId, 'launch', response),
		'POST /decision': () => decide(ctx, service, session, request, workspaceId, appId, response),
	};
	return table[`${method} ${tail ?? (appId ? 'one' : 'list')}`] ?? null;
}

export function createAppApprovalsRoutes({ config, pg, verifySession, env = process.env }) {
	const ctx = { config, pg, reply: (res, status, body) => sendJson(res, status, body, config) };
	return async function handleAppApprovals(url, request, response) {
		const match = ROUTE.exec(url.pathname);
		if (!match || !appApprovalsEnabled(env)) return false;
		try {
			const session = callerSession(request, config, verifySession);
			const run = dispatch(ctx, pg.asService(), session, request, url, match, response);
			if (!run) return false;
			await run();
			return true;
		} catch (error) {
			respondWithError(response, error, config);
			return true;
		}
	};
}
