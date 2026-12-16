#!/usr/bin/env node
/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-api.mjs                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/05/18 21:19:16 by dlesieur          #+#    #+#             */
/*   Updated: 2026/05/18 21:19:16 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { wouldBlankDatabase } from './bridge-object-db-guard.mjs';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pagesToGraph } from './bridge-graph.mjs';
import { writeJsonResponse } from './bridge-json-response.mjs';
import { fixedMessage, logUpstream, publicErrorFrame, publicSentence } from './bridge-error-sentences.mjs';
import { readLinkEdges } from './bridge-graph-edges.mjs';
import { overviewRequest, mergeGraphs } from './bridge-graph-data.mjs';
import { pkColumnForEngine, recordNoteId, recordNotePageBody, recordNoteRefresh, recordSubitemNoteBody } from './bridge-records.mjs';
import { customAppProperties, customAppWrite, isCustomAppProperties } from './bridge-custom-app-rules.mjs';
import { hostsOf } from './bridge-app-widget-rules.mjs';
import { resetApprovalsOnAddressChange } from './bridge-app-approvals.mjs';
import { MARKETPLACE_WORKSPACE_ID, canChangePageSharing, canReadAsNonMember, canReadPageRow, canReadPageRowAsMember, ownerHoldsPage, pageVisibility, sameId, withoutForeignSharingChanges } from './bridge-page-read.mjs';
import { pageContentText, pagePublishText } from './bridge-page-text.mjs';
import { liveReadableWorkspaces, privateWorkspaceOf } from './bridge-live-workspaces.mjs';
import { bestShareLevel, shareDenies, shareGrantsRead, shareGrantsWrite } from './bridge-share-rules.mjs';
import { pageAccessLevel, pageRuleLevel } from './bridge-page-access.mjs';
import { createShareRuleStore } from './bridge-perms-rules.mjs';
import { QUERY_ROUTER_TABLE, countFromRange, moderationWarningBody, publishRealtime, readInChunks } from './bridge-social-core.mjs';
import { publishPageAccess } from './bridge-page-access-fanout.mjs';
import { idChunks, inFilter } from './bridge-paging.mjs';
import { BAAS_FETCH_TIMEOUT_MS, readBaasJson } from './bridge-baas-body.mjs';
import { clientIpBootWarning, handleAuthExchange, EXCHANGE_PATH } from './bridge-auth-exchange.mjs';
import { resolveTurnstileToken, turnstileBootLine, turnstileSettingsFromEnv } from './bridge-turnstile.mjs';
import { cutOffSessions, sessionCutoffsFromConfig, startSessionCutoffPoller } from './bridge-session-cutoff.mjs';
import { startSessionRevocationPoller } from './bridge-session-revocations.mjs';
import { startModerationRetractPoller } from './bridge-moderation-retract.mjs';
import { bridgeBootIsDegraded, bridgeBootLine, bridgeHealthState, deliveredAnswer, recordDeliveredSession, sessionClock, sessionStateFromConfig } from './bridge-sessions.mjs';
import { createAccountHandler } from './bridge-account-mounts.mjs';
import { mfaBootLine, mfaRequiredFor } from './bridge-account-mfa-state.mjs';
import { handoffLookupKey, openHandoffRecord, sealHandoffRecord } from './bridge-shared-store.mjs';
import { createKv } from './bridge-kv.mjs';
import { createPg } from './bridge-pg.mjs';
import { createPatGate, patWritePayload } from './bridge-pat-middleware.mjs';
import { assertAccountNotRefused } from './bridge-account-moderation.mjs';
import { ADMIN_WORKSPACE_ID, ensureAdminRights, ensureAdminRoleGrant } from './bridge-admin-rights.mjs';
import { claimPlatformRole, isAdminAddress, platformRoleReader, readPlatformRole } from './bridge-roles.mjs';
import { UUID_REGEX, safeCompareText, safeText, signAppSessionToken, verifyAppSessionToken } from './bridge-session-token.mjs';
// Re-exported so every existing caller (bridge-chat, bridge-rtc, db-isolation-suite, the tests)
// keeps importing the token helpers from here, as before the move.
export { signAppSessionToken, verifyAppSessionToken } from './bridge-session-token.mjs';
import { bindRateLimitStore, takeToken } from './bridge-ratelimit.mjs';
import { createFromMarkdownRoute } from './bridge-pages-from-markdown.mjs';
import { countingFetch } from './bridge-server-timing.mjs';
import { createAgentHandler } from './bridge-agent.mjs';
import { createRunnerHandler } from './bridge-runner.mjs';
import { createRealtimeTokenHandler } from './bridge-realtime-token.mjs';
import { createWhiteboardHandler } from './bridge-whiteboard.mjs';
import { createIdeTokenHandler } from './bridge-ide-token.mjs';
import { createConnectorHandler } from './bridge-connector.mjs';
import { createOAuthHandler } from './bridge-oauth.mjs';
import { createChatHandler } from './bridge-chat.mjs';
import { createNotifyHandler } from './bridge-notify.mjs';
import { createPushHandler } from './bridge-push.mjs';
import { createMediaHandler } from './bridge-media.mjs';
import { readMemberWorkspace } from './bridge-media-workspace.mjs';
import { validateBackground } from './bridge-background-rules.mjs';
import { createTasksHandler } from './bridge-tasks.mjs';
import { createCommentsHandler } from './bridge-comments.mjs';
import { createPublicHandler } from './bridge-public.mjs';
import { createCollabHandler } from './bridge-collab.mjs';
import { bumpAccessAfter, touchesPageAccess } from './bridge-access-generation.mjs';
import { createPageMapCache } from './bridge-page-map-cache.mjs';
import { createWorkspaceInvitesHandler } from './bridge-workspace-invites.mjs';
import { createMemberAttributesHandler } from './bridge-member-attributes.mjs';
import { createCommunityHandler } from './bridge-communities.mjs';
import { createFeedHandler } from './bridge-feed.mjs';
import { createPersonalizationHandler } from './bridge-personalization.mjs';
import { createRecsHandler } from './bridge-recs.mjs';
import { createCapabilitiesHandler } from './bridge-capabilities.mjs';
import { createEventsHandler } from './bridge-events.mjs';
import { createIssuesHandler } from './bridge-issues.mjs';
import { createActivityEmitter } from './bridge-activity.mjs';
import { createActivityConsent } from './bridge-activity-consent.mjs';
import { startActivityMaintenance } from './bridge-activity-maintenance.mjs';
import { createModerationConsoleHandler } from './bridge-moderation-console.mjs';
import { runWsCanary } from './bridge-realtime-ws-lane.mjs';
import { createRecsHealthHandler } from './bridge-recs-health.mjs';
import { createPermsHandler } from './bridge-perms.mjs';
import { answerWithOrigin, requestOriginConfig, strictOriginRefusal } from './bridge-cors-origin.mjs';
import { createPageAccessRequestsHandler } from './bridge-page-access-requests.mjs';
import { createProfileHandler } from './bridge-profile.mjs';
import { createRtcTokenHandler } from './bridge-rtc.mjs';
import { createSocialHandler } from './bridge-social.mjs';
import { handleAutomationWebhook } from './bridge-automations-webhook.mjs';
import { createRequestMeter } from './bridge-perf.mjs';
import { createBaasTransport } from './bridge-baas-transport.mjs';
import { askBeforeWrite } from './bridge-moderation-gate.mjs';
import { createEmbedHandler } from './bridge-embed.mjs';
import { validatedDatabaseState, validatedPageContent } from './bridge-content-validation.mjs';
import { storedMediaText } from './bridge-media-sign.mjs';
import { linkedTablesSchema } from './bridge-schemaless-tables.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const APP_ROOT = resolve(SCRIPT_DIR, '..');

function readOptionalEnvFile(file) {
	if (!existsSync(file)) return '';
	try {
		return readFileSync(file, 'utf8');
	} catch (error) {
		if (error?.code === 'EACCES' || error?.code === 'ENOENT') {
			console.warn(`[osionos-bridge] skipped unreadable optional env file: ${file}`);
			return '';
		}
		throw error;
	}
}

for (const file of [
	resolve(APP_ROOT, '.env.local'),
	resolve(APP_ROOT, '.env'),
	resolve(APP_ROOT, '../../../.env.local'),
	resolve(APP_ROOT, '../../opposite-osiris/.env.local'),
	resolve(APP_ROOT, '../../opposite-osiris/.env'),
	resolve(APP_ROOT, '../../../apps/grobase/.env.local'),
]) {
	const envText = readOptionalEnvFile(file);
	if (!envText) continue;
	for (const rawLine of envText.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (!line || line.startsWith('#') || !line.includes('=')) continue;
		const [key, ...valueParts] = line.split('=');
		let value = valueParts.join('=').trim();
		if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
		if (key && process.env[key] === undefined) process.env[key] = value;
	}
}

const EMAIL_ATEXT = "A-Za-z0-9!#$%&'*+/=?^_`{|}~-";
const EMAIL_LOCAL_PART = String.raw`(?:[${EMAIL_ATEXT}]+(?:\.[${EMAIL_ATEXT}]+)*|"[^"\r\n]+")`;
const EMAIL_DOMAIN_LABEL = '(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)';
const EMAIL_REGEX = new RegExp(String.raw`^${EMAIL_LOCAL_PART}@(?>${EMAIL_DOMAIN_LABEL}\.)+[A-Za-z]{2,63}$`.replace('(?>', '(?:'));
const BRIDGE_FIELDS = new Set(['provider', 'subject', 'email', 'name', 'jti', 'emailVerified']);
const SENSITIVE_FIELD_PATTERN = /password|pass|secret|service|role|key|jwt|token|cookie|consent|birth|city|address|phone|profile|metadata|database|connection/i;
const DEFAULT_TIMESTAMP_SKEW_MS = 5 * 60 * 1000;
const DEFAULT_HANDOFF_TTL_MS = 90 * 1000;
const DEFAULT_SESSION_TTL_SECONDS = 60 * 60;
const DEFAULT_JSON_BODY_LIMIT_BYTES = 16_384;
const PAGE_JSON_BODY_LIMIT_BYTES = 6 * 1024 * 1024;
// The grobase WAF refuses a non-file body over 128 KB (SecRequestBodyNoFilesLimit 131072) and
// lifts it only on a few named paths — osionos_pages is not one of them. Its 400 surfaced here
// as a 502 the outbox retried forever, stalling every page queued behind it (live, 2026-10-28).
const EDGE_PAGE_BODY_LIMIT_BYTES = 131_072;
const DEFAULT_UNSPLASH_PER_PAGE = 12;
const MAX_UNSPLASH_PER_PAGE = 30;
const TRANSLATION_FETCH_TIMEOUT_MS = 6_000;
// The multi-engine graph overview pages tens of thousands of rows — needs headroom.
const GRAPH_FETCH_TIMEOUT_MS = 20_000;
const MAX_CLAUDE_TOOL_RESULT_TEXT = 120_000;
const PAGE_SURFACE_VALUES = new Set(['page', 'agent', 'home', 'folder', 'wiki', 'app', 'code']);
// Shared, system-owned global marketplace (app records are surface 'app' under this database).
const MARKETPLACE_DATABASE_ID = '5a4b1c2d-2222-4222-8222-000000000002';
const MARKETPLACE_SYSTEM_USER = '5a4b1c2d-0000-4000-8000-000000000000';
const TRANSLATABLE_BLOCK_TYPES = new Set([
	'paragraph',
	'heading_1',
	'heading_2',
	'heading_3',
	'heading_4',
	'heading_5',
	'heading_6',
	'bulleted_list',
	'numbered_list',
	'to_do',
	'toggle',
	'quote',
	'callout',
	'image',
	'video',
	'audio',
	'file',
]);
const WORKSPACE_PERMISSIONS = new Set(['create', 'read', 'update', 'delete', 'admin']);
const CLAUDE_AGENT_VALUES = new Set(['general-purpose', 'Explore', 'Plan']);
const CLAUDE_MODEL_VALUES = new Set(['default', 'sonnet', 'opus', 'haiku']);
const CLAUDE_EFFORT_VALUES = new Set(['low', 'medium', 'high', 'xhigh']);
const CLAUDE_TOOL_MAP = {
	app: ['mcp__osionos__osionos_describe_app'],
	status: ['mcp__osionos__osionos_status'],
	workspace: ['mcp__osionos__osionos_list_workspaces'],
	list: ['mcp__osionos__osionos_list_pages'],
	search: ['mcp__osionos__osionos_search_pages'],
	read: ['mcp__osionos__osionos_read_page'],
	create: ['mcp__osionos__osionos_create_page'],
	update: ['mcp__osionos__osionos_update_page', 'mcp__osionos__osionos_append_to_page'],
	archive: ['mcp__osionos__osionos_archive_page'],
};

// Throws at boot on a Turnstile misconfiguration (see turnstileSettingsFromEnv).
function turnstileConfigFromEnv(env) {
	const { mode, secret, bypass } = turnstileSettingsFromEnv(env);
	return { turnstileMode: mode, turnstileSecret: secret, turnstileBypassLocal: bypass };
}

export function configFromEnv(env = process.env) {
	const appUrl = (env.OSIONOS_APP_URL ?? env.PUBLIC_OSIONOS_APP_URL ?? 'http://localhost:3001').replace(/\/$/, '');
	return {
		port: Number(env.OSIONOS_BRIDGE_PORT ?? 4000),
		listenHost: env.OSIONOS_BRIDGE_HOST || '0.0.0.0',
		strictOrigin: env.OSIONOS_BRIDGE_STRICT_ORIGIN === '1',
		appUrl,
		callbackPath: env.OSIONOS_BRIDGE_CALLBACK_PATH ?? '/',
		allowedOrigin: env.OSIONOS_ALLOWED_ORIGIN ?? appUrl,
		// The hosts this deployment is served from, the bridge's own included: an app's widget is
		// never framed from one of their sites (apps-os AO58). OSIONOS_OWN_SITES names any other.
		ownHosts: hostsOf([
			appUrl, env.OSIONOS_ALLOWED_ORIGIN, env.PUBLIC_OSIONOS_APP_URL, env.OSIONOS_BAAS_URL, env.PUBLIC_BAAS_URL,
			env.OSIONOS_OAUTH_REDIRECT_URI, ...String(env.OSIONOS_OWN_SITES ?? '').split(','),
		]),
		sharedSecret: env.OSIONOS_BRIDGE_SHARED_SECRET ?? '',
		appSessionSecret: env.OSIONOS_APP_SESSION_SECRET ?? '',
		// Google OAuth for the Connections catalog `live` apps. Reuses the same
		// Google project as the Mail/Calendar bridges (GOOGLE_CLIENT_ID/SECRET);
		// the redirect URI must be registered on that project (see the migration
		// note). Empty → the /start route 503s and the UI falls back to a registry add.
		googleClientId: env.OSIONOS_GOOGLE_CLIENT_ID ?? env.GOOGLE_CLIENT_ID ?? '',
		googleClientSecret: env.OSIONOS_GOOGLE_CLIENT_SECRET ?? env.GOOGLE_CLIENT_SECRET ?? '',
		oauthRedirectUri: env.OSIONOS_OAUTH_REDIRECT_URI ?? 'https://localhost:4000/api/app-connections/oauth/callback',
		baasUrl: (env.OSIONOS_BAAS_URL ?? env.PUBLIC_BAAS_URL ?? 'http://localhost:8000').replace(/\/$/, ''),
		// The tenant api-key owner-scopes reads to the seeded business data. Default: container
		// DNS, when grobase shares this daemon. Behind a link only Kong is relayed, so the link
		// sets Kong's public route (http://mini-baas-kong:8000/query/v1); a blank value means
		// the default, as the link writes one for a local grobase.
		queryRouterUrl: (env.OSIONOS_QUERY_ROUTER_URL || 'http://mini-baas-query-router:4001').replace(/\/$/, ''), // NOSONAR S5332: internal docker-network / test-double URL, TLS ends at the edge
		baasApiKey: env.OSIONOS_BAAS_API_KEY ?? env.BAAS_API_KEY ?? env.VITE_BAAS_API_KEY ?? '',
		// Adapter-registry lists the tenant's databases; it trusts X-Baas-Tenant-Id
		// (no Kong route works from the browser — anon key 401s on /admin/v1). The
		// tenant id is taken from env, or derived from the api-key via tenant-control.
		// Behind a link the registry is not relayed, so the link sets Kong's
		// service_role-only route (http://mini-baas-kong:8000/admin/v1); blank = default.
		adapterRegistryUrl: (env.OSIONOS_ADAPTER_REGISTRY_URL || 'http://mini-baas-adapter-registry-go:3021').replace(/\/$/, ''), // NOSONAR S5332: internal docker-network / test-double URL, TLS ends at the edge
		// Set by a link that reaches grobase over Tailscale Funnel, where the WAF refuses
		// /admin/v1 (rule 10130): the tenant's own mount list, opened by the tenant api-key.
		// Blank = the registry above.
		tenantMountsUrl: (env.OSIONOS_TENANT_MOUNTS_URL ?? '').trim().replace(/\/$/, ''),
		tenantControlUrl: (env.OSIONOS_TENANT_CONTROL_URL ?? 'http://mini-baas-tenant-control:3022').replace(/\/$/, ''), // NOSONAR S5332: internal docker-network / test-double URL, TLS ends at the edge
		baasTenantId: env.OSIONOS_BAAS_TENANT_ID ?? env.VITE_BAAS_TENANT_ID ?? env.BAAS_TENANT_ID ?? '',
		gatewayUrl: (env.AUTH_GATEWAY_URL ?? 'http://auth-gateway:8787').replace(/\/$/, ''), // NOSONAR S5332: internal docker-network / test-double URL, TLS ends at the edge
		publicApiKey: env.PUBLIC_BAAS_ANON_KEY ?? env.KONG_PUBLIC_API_KEY ?? '',
		...turnstileConfigFromEnv(env),
		serviceKey: env.SERVICE_ROLE_KEY ?? env.KONG_SERVICE_API_KEY ?? env.BAAS_SERVICE_ROLE_KEY ?? '',
		requireBaas: env.OSIONOS_BRIDGE_REQUIRE_BAAS === 'true',
		persistence: env.OSIONOS_BRIDGE_PERSISTENCE ?? 'auto',
		// 'off' is the operator's escape hatch for a deployment without public.auth_session_cutoffs.
		sessionCutoffsMode: String(env.OSIONOS_SESSION_CUTOFFS ?? '').trim().toLowerCase() === 'off' ? 'off' : 'on',
		// The same escape hatch for the session rows and the per-session revocations.
		sessionRecordsMode: String(env.OSIONOS_SESSION_RECORDS ?? '').trim().toLowerCase() === 'off' ? 'off' : 'on',
		// A configured Redis is what makes the handoff and the replay markers shared.
		redisUrl: String(env.OSIONOS_BRIDGE_REDIS_URL ?? '').trim(),
		// The one header that names the client address; without it the peer is the proxy.
		clientIpHeader: String(env.OSIONOS_BRIDGE_CLIENT_IP_HEADER ?? '').trim(),
		ipHashSecret: String(env.OSIONOS_BRIDGE_IP_HASH_SECRET ?? ''),
		// The page PATCH's version precondition, staged: off until every client sends a
		// baseVersion. With it on, a content-bearing PATCH without a baseVersion is
		// compared against the stored content and refused when they differ. It reads the
		// page's `version` column, so it only turns on after the migration that adds it.
		strictPageVersion: ['1', 'true'].includes(String(env.OSIONOS_PAGE_STRICT_VERSION ?? '').trim().toLowerCase()),
		translationApiUrl: (env.OSIONOS_TRANSLATION_API_URL ?? env.VITE_TRANSLATION_API_URL ?? '').trim(),
		timestampSkewMs: Number(env.OSIONOS_BRIDGE_TIMESTAMP_SKEW_MS ?? DEFAULT_TIMESTAMP_SKEW_MS),
		handoffTtlMs: Number(env.OSIONOS_BRIDGE_HANDOFF_TTL_MS ?? DEFAULT_HANDOFF_TTL_MS),
		sessionTtlSeconds: Number(env.OSIONOS_APP_SESSION_TTL_SECONDS ?? DEFAULT_SESSION_TTL_SECONDS),
		emailHashSalt: env.OSIONOS_BRIDGE_EMAIL_HASH_SALT ?? env.OSIONOS_BRIDGE_SHARED_SECRET ?? 'osionos-local-email-hash',
		unsplashAccessKey: env.UNSPLASH_ACCESS_KEY ?? env.OSIONOS_UNSPLASH_ACCESS_KEY ?? '',
		pixabayApiKey: env.PIXABAY_API_KEY ?? env.PIXABAY_API ?? '',
		// Web Push (RFC 8291/8292). Keys are generated by scripts/gen-local-env.sh
		// (or vault). Push is dormant when the keypair is unset — sends no-op.
		vapid: {
			publicKey: env.OSIONOS_VAPID_PUBLIC_KEY ?? '',
			privateKey: env.OSIONOS_VAPID_PRIVATE_KEY ?? '',
			subject: env.OSIONOS_VAPID_SUBJECT ?? 'mailto:admin@osionos.local',
		},
		// Off unless explicitly set: the Claude CLI route runs a child with
		// bypassPermissions. Caveat: never set this on a public deployment.
		agentClaudeEnabled: env.OSIONOS_AGENT_CLAUDE === '1',
		// Account-level administrators. These emails are promoted to is_admin at
		// login (sticky in the DB, so the flag survives later env changes).
		// Opt-in: no variable, no administrator — a deployment that forgets it
		// promotes nobody, whoever signs in.
		adminEmails: (env.OSIONOS_ADMIN_EMAILS ?? '')
			.split(',').map((value) => value.trim().toLowerCase()).filter(Boolean),
	};
}

// Admins are provisioned as members of the admin workspace at login (bridge-admin-rights.mjs).
export { ADMIN_WORKSPACE_ID };

export function stableStringify(value) {
	if (value === null || typeof value !== 'object') return JSON.stringify(value);
	if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
	const entries = Object.keys(value)
		.sort((left, right) => left.localeCompare(right))
		.map((key) => JSON.stringify(key) + ':' + stableStringify(value[key]));
	return '{' + entries.join(',') + '}';
}

/** prismatica ADR 0003: the header that tells the auth gateway this bridge verified the
 *  request's Turnstile token itself, so the gateway does not siteverify the spent token again.
 *  Signed over the second, the path and the exact body sent; the gateway accepts it once. */
export const TURNSTILE_PROOF_HEADER = 'x-osionos-bridge-proof';
export function turnstileProof(secret, path, body, nowSec = Math.floor(Date.now() / 1000)) {
	return `${nowSec}.${createHmac('sha256', secret).update(`${nowSec}.turnstile.${path}.${stableStringify(body)}`).digest('hex')}`;
}

export function bridgeSignature(secret, timestamp, payload) {
	return createHmac('sha256', secret).update(`${timestamp}.${stableStringify(payload)}`).digest('hex');
}

function randomToken() {
	return randomBytes(32).toString('base64url');
}

function safeCompareHex(left, right) {
	if (!/^[a-f0-9]{64}$/i.test(left) || !/^[a-f0-9]{64}$/i.test(right)) return false;
	const leftBuffer = Buffer.from(left, 'hex');
	const rightBuffer = Buffer.from(right, 'hex');
	return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function slugify(value, fallback) {
	return safeText(value, 80).toLowerCase().replaceAll(/[^a-z0-9]+/g, '-').replaceAll(/^-|-$/g, '') || fallback;
}

function uuidFromHash(value) {
	const hex = createHash('sha256').update(value).digest('hex').slice(0, 32).split('');
	hex[12] = '5';
	hex[16] = ((Number.parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
	return `${hex.slice(0, 8).join('')}-${hex.slice(8, 12).join('')}-${hex.slice(12, 16).join('')}-${hex.slice(16, 20).join('')}-${hex.slice(20, 32).join('')}`;
}

function emailHash(email, config) {
	return createHmac('sha256', config.emailHashSalt).update(email).digest('hex');
}

function requireUuid(value, fieldName) {
	const normalized = safeText(value, 80);
	if (!UUID_REGEX.test(normalized)) throw Object.assign(new Error(`${fieldName} must be a UUID.`), { status: 422 });
	return normalized;
}

function requirePageReference(value) {
	const normalized = safeText(value, 220);
	if (!normalized) throw Object.assign(new Error('pageId is required.'), { status: 422 });
	return normalized;
}

function optionalUuid(value, fieldName) {
	if (value === null) return null;
	if (value === undefined || value === '') return undefined;
	return requireUuid(value, fieldName);
}

function hasOwn(value, key) {
	return Object.hasOwn(value, key);
}

function safeJsonArray(value, fallback = []) {
	return Array.isArray(value) ? value : fallback;
}

function safeJsonObject(value, fieldName, fallback = {}) {
	if (value === undefined) return fallback;
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		throw Object.assign(new Error(`${fieldName} must be an object.`), { status: 422 });
	}
	return value;
}

function safeTimestampOrNull(value, fieldName) {
	if (value === null || value === '') return null;
	const timestamp = safeText(value, 64);
	if (!timestamp || Number.isNaN(Date.parse(timestamp))) {
		throw Object.assign(new Error(`${fieldName} must be an ISO timestamp or null.`), { status: 422 });
	}
	return new Date(timestamp).toISOString();
}

const PAGE_RECURRENCE_EVERY = new Set(['none', 'day', 'week', 'month']);

/** Normalize a template recurrence config to a safe jsonb value, or null. */
function safeRecurrence(value) {
	if (value === null || value === undefined) return null;
	if (typeof value !== 'object' || Array.isArray(value)) return null;
	const every = PAGE_RECURRENCE_EVERY.has(value.every) ? value.every : 'none';
	if (every === 'none') return { every: 'none' };
	return {
		every,
		nextDueAt: safeTimestampOrNull(value.nextDueAt ?? null, 'recurrence.nextDueAt'),
		lastRunAt: safeTimestampOrNull(value.lastRunAt ?? null, 'recurrence.lastRunAt'),
	};
}

function normalizePermission(value) {
	const permission = safeText(value, 16) || 'read';
	return WORKSPACE_PERMISSIONS.has(permission) ? permission : 'read';
}

function responseStatusForBaasFailure(status) {
	if (status === 401 || status === 403) return 403;
	if (status === 404) return 404;
	// Kong's rate limit: the caller should back off, not read it as a broken upstream.
	if (status === 429) return 429;
	return 502;
}

function queryRouterStatus(httpStatus, body) {
	if (httpStatus === 400 && /not mounted|engine.*not|not.*engine/i.test(body)) return 503;
	if (httpStatus === 502 && /data-plane.*forward.*failed/i.test(body)) return 503;
	return responseStatusForBaasFailure(httpStatus);
}

function assignPayloadValue(row, payload, payloadKey, rowKey, mapper) {
	if (hasOwn(payload, payloadKey)) row[rowKey] = mapper(payload[payloadKey]);
}

function textOrNull(value, limit) {
	return safeText(value, limit) || null;
}

function nullablePostgrestFilter(value, mapper = (item) => safeText(item, 160)) {
	if (value === undefined) return undefined;
	if (value === null) return 'is.null';
	return `eq.${mapper(value)}`;
}

export function validateBridgePayload(payload) {
	if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
		throw Object.assign(new Error('Bridge payload must be an object.'), { status: 422 });
	}
	const keys = Object.keys(payload);
	for (const key of keys) {
		if (!BRIDGE_FIELDS.has(key)) {
			const message = SENSITIVE_FIELD_PATTERN.test(key) ? 'Sensitive bridge field rejected.' : 'Unexpected bridge field rejected.';
			throw Object.assign(new Error(message), { status: 422 });
		}
	}
	const provider = safeText(payload.provider, 32);
	const subject = safeText(payload.subject, 80);
	const email = safeText(payload.email, 320).toLowerCase();
	const name = safeText(payload.name, 80) || email.split('@')[0];
	const jti = safeText(payload.jti, 80);
	if (provider !== 'prismatica') throw Object.assign(new Error('Unsupported identity provider.'), { status: 422 });
	if (!UUID_REGEX.test(subject)) throw Object.assign(new Error('Bridge subject must be a Prismatica UUID.'), { status: 422 });
	if (!EMAIL_REGEX.test(email)) throw Object.assign(new Error('Bridge email is invalid.'), { status: 422 });
	if (!UUID_REGEX.test(jti)) throw Object.assign(new Error('Bridge jti must be a UUID.'), { status: 422 });
	const normalized = { provider, subject, email, name, jti };
	// Present only when the gateway sent it: the HMAC is over this copy, so an
	// old gateway that signs without the field must still verify.
	if (hasOwn(payload, 'emailVerified')) {
		if (typeof payload.emailVerified !== 'boolean') throw Object.assign(new Error('Bridge emailVerified must be a boolean.'), { status: 422 });
		normalized.emailVerified = payload.emailVerified;
	}
	return normalized;
}

export function verifyBridgeRequest({ headers, payload, secret, now = Date.now(), timestampSkewMs = DEFAULT_TIMESTAMP_SKEW_MS }) {
	if (!secret) throw Object.assign(new Error('osionos bridge secret is not configured.'), { status: 503 });
	const timestampHeader = headers['x-prismatica-bridge-timestamp'] ?? headers['X-Prismatica-Bridge-Timestamp'];
	const signatureHeader = headers['x-prismatica-bridge-signature'] ?? headers['X-Prismatica-Bridge-Signature'];
	const timestamp = Number(timestampHeader);
	if (!Number.isFinite(timestamp) || Math.abs(now - timestamp) > timestampSkewMs) {
		throw Object.assign(new Error('Bridge assertion timestamp is outside the allowed window.'), { status: 401 });
	}
	const normalizedPayload = validateBridgePayload(payload);
	const expected = bridgeSignature(secret, String(timestampHeader), normalizedPayload);
	if (typeof signatureHeader !== 'string' || !safeCompareHex(expected, signatureHeader)) {
		throw Object.assign(new Error('Bridge signature is invalid.'), { status: 401 });
	}
	return { ...normalizedPayload, subject: normalizedPayload.subject.toLowerCase() };
}

/**
 * Claims the jti of a verified gateway assertion. The marker lives 2 × skew, because a
 * timestamp up to +skew in the future is still accepted: a marker of one window would let
 * the same assertion through a second time. A bad signature never reaches this function, so
 * it never burns a jti.
 */
export async function claimBridgeReplay(kv, jti, ttlMs) {
	const claimed = await kv.setNx(`replay:${jti}`, '1', ttlMs);
	if (!claimed) throw Object.assign(new Error('Bridge assertion replay rejected.'), { status: 409 });
	return true;
}

function bearerToken(request) {
	const header = String(request.headers.authorization ?? request.headers.Authorization ?? '');
	const match = /^Bearer\s+(.+)$/i.exec(header);
	if (!match) throw Object.assign(new Error('App session bearer token is required.'), { status: 401 });
	return match[1].trim();
}

function requireBaasConfig(config) {
	if (!config.baasUrl || !config.serviceKey) {
		throw Object.assign(new Error('osionos BaaS service-role access is not configured.'), { status: 503 });
	}
}

/** The 502 a broken BaaS body raises here; readBaasJson only words the message. */
function baasFail(message) {
	return Object.assign(new Error(message), { status: 502 });
}

/** Refuse a page write the edge would refuse, as a 413 the client can tell from a transient failure. */
function assertPageWriteFitsEdge(path, method, payload) {
	if (payload === undefined || (method !== 'POST' && method !== 'PATCH') || !/^osionos_pages(?:\?|$)/.test(path)) return;
	if (Buffer.byteLength(payload) <= EDGE_PAGE_BODY_LIMIT_BYTES) return;
	throw Object.assign(new Error('This page is too large to save (over 128 KB). Move pictures or long pasted text into files, then edit again.'), { status: 413, code: 'page_too_large' });
}

/**
 * A failure that is the BaaS's, not the bridge's: an answered error (any `status`), our
 * timeout, or a refused connection. A fail-closed catch swallows only these (#59).
 * Caveat: fetch reports a refused connection as a TypeError, so a bridge TypeError
 * ("x is not a function") inside the guarded call is swallowed too; keep the try narrow.
 */
function isBaasFailure(error) {
	return Number.isInteger(error?.status) || error?.name === 'AbortError' || error instanceof TypeError;
}

/** One service-role REST call answered 2xx, its body unread: for the reader that needs the headers too. */
// `idempotent` marks a POST the far end may see twice: an RPC that only reads, or a keyed insert
// whose key conflict the caller resolves (insertPageOnce). The transport replays it once after a
// dead keep-alive socket or a proxy 502 (scripts/bridge-baas-transport.mjs); never set it on any
// other write.
async function baasRestResponse(config, fetchImpl, path, { method = 'GET', body, prefer, idempotent } = {}) {
	requireBaasConfig(config);
	const headers = {
		Accept: 'application/json',
		apikey: config.serviceKey,
		Authorization: `Bearer ${config.serviceKey}`,
	};
	if (body !== undefined) headers['Content-Type'] = 'application/json';
	if (prefer) headers.Prefer = prefer;
	const payload = body === undefined ? undefined : JSON.stringify(body);
	assertPageWriteFitsEdge(path, method, payload);

	const response = await fetchWithTimeout(fetchImpl, `${config.baasUrl}/rest/v1/${path}`, {
		method,
		headers,
		body: payload,
		...(idempotent ? { idempotent: true } : {}),
	}, BAAS_FETCH_TIMEOUT_MS);
	if (!response.ok) {
		const text = await response.text().catch(() => '');
		const status = responseStatusForBaasFailure(response.status);
		throw Object.assign(new Error(`BaaS request failed with ${response.status}: ${text.slice(0, 160)}`), { status, upstreamStatus: response.status, upstreamText: text.slice(0, 160) });
	}
	return response;
}

async function baasRest(config, fetchImpl, path, options) {
	return readBaasJson(await baasRestResponse(config, fetchImpl, path, options), { service: 'service-role PostgREST', empty: null, fail: baasFail });
}

/**
 * Read one BaaS answer as JSON for a caller that has a fixed way of naming a failure.
 * The non-2xx branch stays here — each reader maps that status itself and needs the
 * body text to map it — while the broken-read rule for a 2xx lives in one place.
 * `empty` is what the caller answers when the response carries no body at all; a body
 * that stops mid-stream, or one that is not JSON, is a 502: every caller here answers
 * "no rows" through `empty`, and a decision taken on that is taken on missing data.
 */
async function readJsonBody(response, { service, empty, failureStatus }) {
	if (!response.ok) {
		const text = await response.text().catch(() => '');
		const status = failureStatus(response.status, text);
		throw Object.assign(new Error(`${service} request failed with ${response.status}: ${text.slice(0, 160)}`), { status });
	}
	return readBaasJson(response, { service, empty, fail: baasFail });
}

/**
 * POST to the grobase query-router (container DNS, or Kong's /query/v1 behind a link) with
 * the tenant api-key. Used by the data graph: the api-key resolves to the tenant + owner-scopes
 * the read to the seeded business records. 503 if the key/url aren't configured.
 */
/** fetch the query-router, turning "the engine never answered" into a 503.
 *  A timeout (our own AbortController) or a refused connection is an engine that is down,
 *  not a bridge fault — surfaced raw it read as `500 This operation was aborted`, and the
 *  database page rendered an engine that was merely offline as a crash. */
async function queryRouterFetch(fetchImpl, url, options, timeoutMs) {
	return engineFetchOrUnavailable(() => fetchWithTimeout(fetchImpl, url, options, timeoutMs), timeoutMs, 'The database engine behind this workspace database');
}

/** Turn "the engine never answered" (our timeout, or a refused connection) into a 503.
 *  Shared by every engine call so a slow registry or query-router reads as offline, never as a 500. */
async function engineFetchOrUnavailable(send, timeoutMs, subject) {
	try {
		return await send();
	} catch (error) {
		const aborted = error?.name === 'AbortError';
		const unreachable = aborted || error instanceof TypeError;
		if (!unreachable) throw error;
		const reason = aborted ? `did not answer within ${timeoutMs} ms` : 'is not reachable';
		throw Object.assign(new Error(`${subject} ${reason} — it may be offline.`), { status: 503 });
	}
}

/** Query-router request headers: the tenant api-key, plus the public anon key that Kong's
 *  /query/v1 route requires (a direct query-router ignores it). */
function queryRouterHeaders(config, extra) {
	const headers = { Accept: 'application/json', ...extra, 'X-Baas-Api-Key': config.baasApiKey };
	if (config.publicApiKey) headers.apikey = config.publicApiKey;
	return headers;
}

async function baasQueryPost(config, fetchImpl, path, body, timeoutMs = BAAS_FETCH_TIMEOUT_MS) {
	if (!config.queryRouterUrl || !config.baasApiKey) {
		throw Object.assign(new Error('osionos query-router access is not configured.'), { status: 503 });
	}
	const response = await queryRouterFetch(fetchImpl, `${config.queryRouterUrl}${path}`, {
		method: 'POST',
		headers: queryRouterHeaders(config, { 'Content-Type': 'application/json' }),
		body: JSON.stringify(body),
	}, timeoutMs);
	return readJsonBody(response, { service: 'query-router', empty: null, failureStatus: responseStatusForBaasFailure });
}

/** GET from the query-router with the tenant api-key. Sibling of
 *  baasQueryPost for read-only routes like /:dbId/schema. */
async function baasQueryGet(config, fetchImpl, path, timeoutMs = BAAS_FETCH_TIMEOUT_MS) {
	if (!config.queryRouterUrl || !config.baasApiKey) {
		throw Object.assign(new Error('osionos query-router access is not configured.'), { status: 503 });
	}
	const response = await queryRouterFetch(fetchImpl, `${config.queryRouterUrl}${path}`, {
		method: 'GET',
		headers: queryRouterHeaders(config),
	}, timeoutMs);
	return readJsonBody(response, { service: 'query-router', empty: null, failureStatus: queryRouterStatus });
}

/** POST (or PUT) to the query-router and return its RAW {status, body} verbatim. WRITES
 *  (insert/update/delete/upsert/txn/ddl/automations) must NOT be coerced — liveWriteClient
 *  classifies each by status (200 ok / 409 conflict / 422 rejected / 5xx fail),
 *  so the upstream status + body pass straight through. */
async function baasQueryPassthrough(config, fetchImpl, path, body, method = 'POST') {
	if (!config.queryRouterUrl || !config.baasApiKey) {
		return { status: 503, body: { ok: false, message: 'osionos query-router access is not configured.' } };
	}
	let response;
	try {
		response = await fetchWithTimeout(fetchImpl, `${config.queryRouterUrl}${path}`, {
			method,
			headers: queryRouterHeaders(config, { 'Content-Type': 'application/json' }),
			body: JSON.stringify(body),
		}, BAAS_FETCH_TIMEOUT_MS);
	} catch (error) {
		return { status: 502, body: { ok: false, message: error instanceof Error ? error.message : String(error) } };
	}
	let readFailed = false;
	const text = await response.text().catch(() => { readFailed = true; return ''; });
	// A write the engine answered but whose body never arrived has no status to classify,
	// so it answers 502 the way an unreachable engine does — never a 200 with no rows.
	// Only on a 2xx: a non-2xx already carries the status the write client classifies,
	// and standing in front of it with a 502 takes that decision away from the client.
	if (readFailed && response.ok) return { status: 502, body: { ok: false, message: 'BaaS response body could not be read (query-router).' } };
	// Ponytail: a non-JSON answer is passed through verbatim and capped at 300 bytes, so a
	// longer answer reaches the write client truncated (and can split a multi-byte char).
	// A 5xx one is a proxy's error page or a stack trace, so it is logged, never forwarded.
	let parsed = null;
	if (text) {
		try { parsed = JSON.parse(text); } catch { parsed = { raw: text.slice(0, 300) }; }
	}
	if (response.status >= 500 && parsed?.raw !== undefined) {
		logUpstream(response.status, parsed.raw);
		parsed = { ok: false, message: fixedMessage(response.status) };
	}
	return { status: response.status, body: parsed };
}

/** GET the tenant's databases from the adapter-registry (container DNS, or Kong's
 *  /admin/v1 behind a link, which admits the service key alone; a direct registry
 *  ignores it). The registry trusts the X-Baas-Tenant-Id header and RLS-scopes to
 *  that tenant. */
export async function baasRegistryGet(config, fetchImpl, path, tenantId, timeoutMs = BAAS_FETCH_TIMEOUT_MS) {
	if (!config.adapterRegistryUrl || !tenantId) {
		throw Object.assign(new Error('osionos adapter-registry tenant id is not configured (set OSIONOS_BAAS_TENANT_ID).'), { status: 503 });
	}
	const response = await engineFetchOrUnavailable(() => fetchWithTimeout(fetchImpl, `${config.adapterRegistryUrl}${path}`, {
		method: 'GET',
		headers: {
			Accept: 'application/json',
			'X-Baas-Tenant-Id': tenantId,
			// The registry RLS maps auth.uid() from the user header, and the rows are
			// owned by the grobase TENANT — so the user header must be the tenant id,
			// NOT the osionos app-session user (who owns nothing here → empty list,
			// which used to silently degrade the panel to the env mock mounts).
			'X-Baas-User-Id': tenantId,
			...(config.serviceKey ? { apikey: config.serviceKey } : {}),
		},
	}, timeoutMs), timeoutMs, 'The adapter-registry');
	return readJsonBody(response, { service: 'adapter-registry', empty: [], failureStatus: responseStatusForBaasFailure });
}

const MOUNTS_RATE_LIMITED = publicSentence('The tenant mount list is rate limited — retry shortly.');
// Names grobase's contract route, not the configured URL, so a Kong prefix stays server-side.
const MOUNTS_ROUTE_MISSING = publicSentence('grobase does not serve GET /v1/tenants/me/mounts — its tenant-control predates the self-serve mount list.');

/** What the caller gets when grobase refuses the tenant mount list. Each refusal reads as an
 *  outage, never as an empty list: a 404 is a tenant-control without the route, and a 429 is
 *  the self-serve bucket that every Funnel client shares. */
function tenantMountsFailure(status) {
	if (status === 404) return { status: 503, message: MOUNTS_ROUTE_MISSING };
	if (status === 401 || status === 403) return { status: 403, message: 'grobase refused the tenant api key on the mount list.' };
	if (status === 429) return { status: 503, message: MOUNTS_RATE_LIMITED };
	return { status: 502, message: `The tenant mount list failed with ${status}.` };
}

/** GET the tenant's own mounts from grobase's self-serve route (tenant-control
 *  GET /v1/tenants/me/mounts). The api-key names the tenant, so no header the bridge or a
 *  client sets can widen the list, and no service key leaves this process. */
export async function baasTenantMountsGet(config, fetchImpl, timeoutMs = BAAS_FETCH_TIMEOUT_MS) {
	if (!config.baasApiKey) {
		throw Object.assign(new Error('osionos tenant api key is not configured (set OSIONOS_BAAS_API_KEY).'), { status: 503 });
	}
	const response = await engineFetchOrUnavailable(() => fetchWithTimeout(fetchImpl, config.tenantMountsUrl, {
		method: 'GET',
		headers: { Accept: 'application/json', Authorization: `Bearer ${config.baasApiKey}` },
	}, timeoutMs), timeoutMs, 'The tenant mount list');
	if (!response.ok) {
		await response.body?.cancel().catch(() => {});
		const failure = tenantMountsFailure(response.status);
		throw Object.assign(new Error(failure.message), { status: failure.status });
	}
	const body = await readJsonBody(response, { service: 'tenant mount list', empty: [], failureStatus: responseStatusForBaasFailure });
	return Array.isArray(body) ? body : (body?.mounts ?? []);
}

/** GET one mount's descriptor from the same self-serve subtree as the list, with the tenant
 *  key. A 404 is a mount tenant-control does not know, or a tenant-control that predates
 *  the route: either way there is no label to show, which is not an outage. */
async function baasTenantDescriptorGet(config, fetchImpl, dbId, timeoutMs = BAAS_FETCH_TIMEOUT_MS) {
	if (!config.baasApiKey) {
		throw Object.assign(new Error('osionos tenant api key is not configured (set OSIONOS_BAAS_API_KEY).'), { status: 503 });
	}
	const url = `${config.tenantMountsUrl}/${encodeURIComponent(dbId)}/descriptor`;
	const response = await engineFetchOrUnavailable(() => fetchWithTimeout(fetchImpl, url, {
		method: 'GET',
		headers: { Accept: 'application/json', Authorization: `Bearer ${config.baasApiKey}` },
	}, timeoutMs), timeoutMs, 'The mount descriptor');
	if (response.status === 404) {
		await response.body?.cancel().catch(() => {});
		throw Object.assign(new Error('grobase has no descriptor for this mount.'), { status: 404 });
	}
	if (!response.ok) {
		await response.body?.cancel().catch(() => {});
		const failure = tenantMountsFailure(response.status);
		throw Object.assign(new Error(failure.message), { status: failure.status });
	}
	return readJsonBody(response, { service: 'mount descriptor', empty: {}, failureStatus: responseStatusForBaasFailure });
}

function postgrestQuery(params) {
	const searchParams = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value !== undefined && value !== null && value !== '') searchParams.set(key, value);
	}
	return searchParams.toString();
}

const COVER_WIDTHS = new Set(['full', 'content']);

// CS15: a cover size is stored as sent or not at all, the ranges of the column CHECKs.
// Unlike cover_position it is never clamped: a PAT caller's out-of-range value is
// reported in `ignored`, not silently rewritten (cover-writer ruling K1).
const COVER_SIZE_FIELDS = {
	coverHeight: (value) => Number.isInteger(value) && value >= 120 && value <= 640,
	coverWidth: (value) => COVER_WIDTHS.has(value),
};

/** A cover size an update may store: null (the clear) or a valid value. */
const isWritableCoverSize = (key, value) => value === null || COVER_SIZE_FIELDS[key](value);

/** The payload minus each cover size that is neither null nor valid, each listed in `ignored`. */
function withoutInvalidCoverSize({ payload, ignored }) {
	const invalid = Object.keys(COVER_SIZE_FIELDS)
		.filter((key) => hasOwn(payload, key) && !isWritableCoverSize(key, payload[key]));
	if (invalid.length === 0) return { payload, ignored };
	const kept = { ...payload };
	for (const key of invalid) delete kept[key];
	return { payload: kept, ignored: [...ignored, ...invalid] };
}

export function pageRowToEntry(row) {
	// The version of the page's CONTENT, as the client PATCHes against it. Absent while
	// the database has no version column (the migration ships separately): every select
	// that feeds this mapper and carries content reads '*' (fetchPageRow, the search, the
	// create's representation), so the column comes for free where it exists and is
	// simply missing where it does not. The only select that names its columns is
	// PAGE_LIST_SELECT — the metadata-only bulk hydrate, which names `version` too (#82).
	const contentVersion = pageVersionOf(row);
	return {
		_id: row.id,
		title: typeof row.title === 'string' && row.title ? row.title : 'Untitled',
		icon: row.icon ?? undefined,
		cover: row.cover ?? undefined,
		coverPosition: typeof row.cover_position === 'number' ? row.cover_position : undefined,
		// Never a null key: the live client's pageStamp tells "no size" by `=== undefined`,
		// so a null would turn every unsized page unclean without an edit (ruling Q3 F2).
		coverHeight: COVER_SIZE_FIELDS.coverHeight(row.cover_height) ? row.cover_height : undefined,
		coverWidth: COVER_SIZE_FIELDS.coverWidth(row.cover_width) ? row.cover_width : undefined,
		updatedAt: row.updated_at ?? row.created_at ?? undefined,
		workspaceId: row.workspace_id,
		ownerId: row.owner_id ?? null,
		visibility: pageVisibility(row.visibility),
		collaborators: safeJsonArray(row.collaborators),
		parentPageId: row.parent_page_id ?? null,
		sortOrder: typeof row.sort_order === 'number' ? row.sort_order : null,
		databaseId: row.database_id ?? null,
		archivedAt: row.archived_at ?? null,
		// content is included ONLY when the column was selected (the list endpoint
		// omits it — see PAGE_LIST_SELECT). Absence MUST stay absent, never []:
		// the client merge does `incoming.content ?? cached` to preserve loaded
		// content, and [] (which safeJsonArray(undefined) returns) would defeat that
		// guard and wipe the cached/server copy. hasOwn distinguishes "not selected"
		// from "selected & empty" (PostgREST returns the key only when selected).
		...(hasOwn(row, 'content') ? { content: safeJsonArray(row.content) } : {}),
		properties: safeJsonArray(row.properties),
		surface: PAGE_SURFACE_VALUES.has(row.surface) ? row.surface : undefined,
		isTemplate: row.is_template === true,
		isDefaultTemplate: row.is_default_template === true,
		templateSurface: row.template_surface === 'profile' || row.template_surface === 'marketplace-app' ? row.template_surface : undefined,
		recurrence: safeRecurrence(row.recurrence),
		...(contentVersion === null ? {} : { contentVersion }),
	};
}

function workspaceRowToEntry(row, member = {}) {
	const stored = row?.settings && typeof row.settings === 'object' && !Array.isArray(row.settings) ? row.settings : {};
	// The Library views ride only their own route (bridge-library-views.mjs), never every session's list.
	const settings = Object.fromEntries(Object.entries(stored).filter(([key]) => key !== 'library'));
	return {
		_id: row.id,
		id: row.id,
		name: typeof row.name === 'string' && row.name ? row.name : 'osionos workspace',
		slug: typeof row.slug === 'string' ? row.slug : '',
		ownerId: row.owner_id,
		plan: typeof settings.plan === 'string' ? settings.plan : 'Bridge',
		settings,
		role: safeText(member.role, 16) || undefined,
		permissions: Array.isArray(member.permissions) ? member.permissions.filter((item) => typeof item === 'string') : undefined,
		createdAt: row.created_at ?? undefined,
		updatedAt: row.updated_at ?? undefined,
	};
}

function fallbackWorkspaceEntry(workspaceId, authContext) {
	return {
		_id: workspaceId,
		id: workspaceId,
		name: 'Claude MCP osionos',
		slug: `mcp-${workspaceId.slice(0, 8)}`,
		ownerId: authContext.userId,
		plan: 'Bridge',
		settings: {
			bridgeProvider: 'prismatica',
			role: 'owner',
			permissions: ['create', 'read', 'update', 'delete', 'admin'],
			plan: 'Bridge',
			memberCount: 1,
		},
		role: 'owner',
		permissions: ['create', 'read', 'update', 'delete', 'admin'],
	};
}

function pageRowsToEntries(rows) {
	return Array.isArray(rows) ? rows.map(pageRowToEntry) : [];
}

function pageCreateRowFromPayload(payload, authContext) {
	const workspaceId = requireUuid(payload.workspaceId, 'workspaceId');
	const parentPageId = optionalUuid(payload.parentPageId, 'parentPageId');
	const databaseId = hasOwn(payload, 'databaseId') && payload.databaseId !== null ? safeText(payload.databaseId, 160) || null : null;
	const visibility = pageVisibility(payload.visibility);
	const surface = PAGE_SURFACE_VALUES.has(payload.surface) ? payload.surface : null;
	const clientId = optionalUuid(payload.id, 'id');
	const row = {
		workspace_id: workspaceId,
		parent_page_id: parentPageId === undefined ? null : parentPageId,
		sort_order: typeof payload.sortOrder === 'number' ? payload.sortOrder : null,
		owner_id: authContext.userId,
		title: safeText(payload.title, 200) || 'Untitled',
		icon: hasOwn(payload, 'icon') ? (safeText(payload.icon, 80) || null) : null,
		cover: hasOwn(payload, 'cover') ? storedMediaText(safeText(payload.cover, 1024) || null) : null,
		database_id: databaseId,
		surface,
		visibility,
		collaborators: safeJsonArray(payload.collaborators),
		properties: safeJsonArray(payload.properties),
		content: validatedPageContent(payload.content),
	};
	// Every insert is keyed, so the transport may resend it after a proxy 502 without making a
	// second page (insertPageOnce). A create without an id gets one here instead of from the
	// column default; both are v4 UUIDs, so callers see no difference.
	row.id = clientId ?? randomUUID();
	// Only attach the cover focal point when the create actually carries one, so a
	// backend that lags the cover_position migration still accepts ordinary inserts.
	if (hasOwn(payload, 'coverPosition') && typeof payload.coverPosition === 'number') {
		row.cover_position = Math.max(0, Math.min(100, payload.coverPosition));
	}
	// Like the focal point, a size is attached only when it is a value: a new row is NULL
	// already. The create answers the stored page (201), which has no `ignored` channel, so
	// an invalid size is dropped here and the answer shows the page without it.
	if (COVER_SIZE_FIELDS.coverHeight(payload.coverHeight)) row.cover_height = payload.coverHeight;
	if (COVER_SIZE_FIELDS.coverWidth(payload.coverWidth)) row.cover_width = payload.coverWidth;
	// Only attach template columns for template creates, so a backend whose schema
	// predates the template migration still accepts ordinary page inserts.
	if (payload.isTemplate === true || payload.isDefaultTemplate === true || payload.recurrence || payload.templateSurface) {
		row.is_template = payload.isTemplate === true;
		row.is_default_template = payload.isDefaultTemplate === true;
		row.recurrence = safeRecurrence(payload.recurrence);
		if (payload.templateSurface === 'profile' || payload.templateSurface === 'marketplace-app') {
			row.template_surface = payload.templateSurface;
		}
	}
	return row;
}

/** The client's own `updatedAt` when sane, else server now. The page store and
 *  its localStorage cache stamp edits with the BROWSER clock, and hydrate's
 *  last-write-wins compares those stamps against this column — stamping server
 *  time here made LWW compare two different clocks, so any skew between the
 *  browser host and this VM let a STALE server copy beat fresher local edits
 *  on reload (measured data loss, not theory). Future-clamped to +5min so a
 *  wildly-ahead client cannot wedge a page against all later edits. */
function pageUpdatedAtFromPayload(payload) {
	const claimed = typeof payload.updatedAt === 'string' ? Date.parse(payload.updatedAt) : NaN;
	if (!Number.isFinite(claimed)) return new Date().toISOString();
	const ceiling = Date.now() + 5 * 60 * 1000;
	if (claimed > ceiling) return new Date().toISOString();
	return new Date(claimed).toISOString();
}

export function pageUpdateRowFromPayload(payload) {
	const row = { updated_at: pageUpdatedAtFromPayload(payload) };
	assignPayloadValue(row, payload, 'workspaceId', 'workspace_id', (value) => requireUuid(value, 'workspaceId'));
	assignPayloadValue(row, payload, 'parentPageId', 'parent_page_id', (value) => optionalUuid(value, 'parentPageId') ?? null);
	assignPayloadValue(row, payload, 'sortOrder', 'sort_order', (value) => typeof value === 'number' ? value : null);
	assignPayloadValue(row, payload, 'title', 'title', (value) => safeText(value, 200) || 'Untitled');
	assignPayloadValue(row, payload, 'icon', 'icon', (value) => textOrNull(value, 80));
	assignPayloadValue(row, payload, 'cover', 'cover', (value) => storedMediaText(textOrNull(value, 1024)));
	assignPayloadValue(row, payload, 'coverPosition', 'cover_position', (value) => typeof value === 'number' ? Math.max(0, Math.min(100, value)) : null);
	// handlePageUpdate lists an invalid size in `ignored` first; the rule is applied here as
	// well so a caller that skips that filter still cannot store one (undefined: no column).
	assignPayloadValue(row, payload, 'coverHeight', 'cover_height', (value) => isWritableCoverSize('coverHeight', value) ? value : undefined);
	assignPayloadValue(row, payload, 'coverWidth', 'cover_width', (value) => isWritableCoverSize('coverWidth', value) ? value : undefined);
	assignPayloadValue(row, payload, 'databaseId', 'database_id', (value) => value === null ? null : textOrNull(value, 160));
	assignPayloadValue(row, payload, 'surface', 'surface', (value) => PAGE_SURFACE_VALUES.has(value) ? value : null);
	assignPayloadValue(row, payload, 'visibility', 'visibility', pageVisibility);
	assignPayloadValue(row, payload, 'collaborators', 'collaborators', (value) => safeJsonArray(value));
	assignPayloadValue(row, payload, 'properties', 'properties', (value) => safeJsonArray(value));
	assignPayloadValue(row, payload, 'content', 'content', validatedPageContent);
	assignPayloadValue(row, payload, 'archivedAt', 'archived_at', (value) => safeTimestampOrNull(value, 'archivedAt'));
	assignPayloadValue(row, payload, 'isTemplate', 'is_template', (value) => value === true);
	assignPayloadValue(row, payload, 'isDefaultTemplate', 'is_default_template', (value) => value === true);
	if (payload.templateSurface === 'profile' || payload.templateSurface === 'marketplace-app') {
		row.template_surface = payload.templateSurface;
	}
	assignPayloadValue(row, payload, 'recurrence', 'recurrence', (value) => safeRecurrence(value));
	return row;
}

function memberHasPermission(member, permission) {
	if (!member) return false;
	const role = safeText(member.role, 16);
	if (role === 'owner' || role === 'admin') return true;
	const permissions = Array.isArray(member.permissions) ? member.permissions.filter((item) => typeof item === 'string') : [];
	return permissions.includes('admin') || permissions.includes(permission);
}

/**
 * The caller's membership may READ a mounted database. A role in the app's vocabulary
 * (owner / admin / editor / viewer, osionos_workspace_members) decides it; a
 * membership that carries no role of its own is decided by its permission list.
 * Caveat: a membership whose list carries 'read' but not 'update' reads and cannot
 * write — the roles the app writes always carry both, so the two never diverge.
 */
export function canReadDatabase(member) {
	if (!member) return false;
	const role = safeText(member.role, 16);
	if (role === 'owner' || role === 'admin' || role === 'editor') return true;
	return memberHasPermission(member, 'read');
}

/**
 * The caller's membership may WRITE rows of a mounted database. It mirrors
 * memberHasPermission('update') on purpose: the workspace permission that opens a page
 * write opens a row write, and nothing else does.
 */
export function canWriteDatabase(member) {
	return memberHasPermission(member, 'update');
}

/**
 * The caller's membership may run DDL — an op that changes the SHAPE of the database
 * other members' rows live in (create_table, drop_table, add_column, drop_column,
 * alter_column_type). It stays with the workspace owner/admin, and with a membership
 * that carries the admin permission.
 * Caveat: a viewer whose permission list carries 'admin' administers the database —
 * the list is the authority for a role the list itself contradicts.
 */
export function canRunDdl(member) {
	return memberHasPermission(member, 'admin');
}

/**
 * How much of a mounted database ONE membership opens, as a comparable number: a bit
 * per capability (read 1, write 2, DDL 4). It is what makes "the most permissive of
 * the caller's own memberships" decidable when a database is mounted in two of the
 * workspaces the caller belongs to.
 */
function memberDatabaseStrength(member) {
	return (canReadDatabase(member) ? 1 : 0) + (canWriteDatabase(member) ? 2 : 0) + (canRunDdl(member) ? 4 : 0);
}

/**
 * The 403 a database gate answers. The code names the CAPABILITY the caller lacks, not
 * their role: a role in the body would tell a caller what the bridge knows about them,
 * and the client renders one message per capability.
 */
function databasePermissionError(capability) {
	const write = capability !== 'read';
	return Object.assign(
		new Error(write ? 'You do not have permission to modify this database.' : 'You do not have permission to read this database.'),
		{ status: 403, code: write ? 'database_permission_denied' : 'database_read_denied' },
	);
}

/** Page-level part of canWritePageRow; the client mirrors the whole rule as canWritePage (tests/canvas/bridge-page-write-agreement.test.ts). */
function mayModifyPage(existing, access, level = null) {
	// An ownerless page follows the ordinary rule: nobody owns it, so only the
	// workspace's owner/admin, a membership carrying 'update' or an explicit
	// editor/owner collaborator may write it. The legacy "owner_id IS NULL is
	// writable by whoever cleared the workspace gate" branch is gone — it made an
	// admin-only membership the writer of a page nobody could re-share or take back.
	if (sameId(existing.owner_id, access.userId)) return true; // the page owner
	if (access.role === 'owner' || access.role === 'admin') return true; // workspace owner/admin
	// A share rule is an explicit decision about this page: a no_access rule refuses
	// the write even when the base rule would grant it, and a can_edit rule grants
	// the write the membership did not carry.
	if (shareDenies(level)) return false;
	if (shareGrantsWrite(level)) return true;
	if (Array.isArray(access.permissions) && access.permissions.includes('update')) return true; // shared-workspace editor
	const collaborators = Array.isArray(existing.collaborators) ? existing.collaborators : [];
	const role = collaborators.find((entry) => entry && sameId(entry.userId, access.userId))?.role;
	return role === 'editor' || role === 'owner'; // explicit page collaborator
}

const COLLABORATOR_ROLES = new Set(['viewer', 'editor']);

/**
 * A page is shared only with members of its workspace: the read path runs the workspace
 * gate after the collaborator check, so anyone else would be listed and still refused.
 * Membership is checked for additions; roles for additions and changes. An unchanged
 * legacy share never blocks an unrelated edit.
 */
async function requireNewCollaboratorsAreMembers(payload, existing, config, fetchImpl) {
	if (!hasOwn(payload, 'collaborators')) return;
	const present = new Map(safeJsonArray(existing.collaborators).map((entry) => [String(entry?.userId ?? '').toLowerCase(), entry?.role]));
	const submitted = safeJsonArray(payload.collaborators);
	const added = submitted.filter((entry) => !present.has(String(entry?.userId ?? '').toLowerCase()));
	const changed = submitted.filter((entry) => !present.has(String(entry?.userId ?? '').toLowerCase())
		|| entry?.role !== present.get(String(entry?.userId ?? '').toLowerCase()));
	if (changed.some((entry) => !UUID_REGEX.test(String(entry?.userId ?? '')) || !COLLABORATOR_ROLES.has(entry?.role))) {
		throw Object.assign(new Error('A collaborator is { userId: <uuid>, role: "viewer" | "editor" }.'), { status: 422 });
	}
	if (added.length === 0) return;
	const workspaceId = hasOwn(payload, 'workspaceId') ? payload.workspaceId : existing.workspace_id;
	const ids = added.map((entry) => entry.userId.toLowerCase());
	const rows = await baasRest(config, fetchImpl, `osionos_workspace_members?${postgrestQuery({ workspace_id: `eq.${workspaceId}`, user_id: `in.(${ids.join(',')})`, select: 'user_id' })}`);
	const members = new Set((Array.isArray(rows) ? rows : []).map((row) => String(row.user_id).toLowerCase()));
	const outsider = ids.find((id) => !members.has(id));
	if (outsider) {
		throw Object.assign(new Error(`User ${outsider} is not a member of this page's workspace. Add them to the workspace before sharing the page with them.`), { status: 422 });
	}
}

/** The 403 a page write refuses with. The message names the page, never the caller's role. */
function pageWriteDenied() {
	return Object.assign(new Error('You do not have permission to modify this page.'), { status: 403 });
}

/** The page-access read refuses (503) past this many pages of ONE workspace: never a partial chain. */
const PAGE_ACCESS_MAX_PAGES = 20000;

const pageMapCache = createPageMapCache();

/** The 503 every page surface answers when the access map cannot be read (C511): never unfiltered rows. */
function pageAccessUnavailable() {
	return Object.assign(new Error('Page access could not be verified right now.'), { status: 503, code: 'page_access_unavailable' });
}

/**
 * The workspace's live id → parent_page_id map, one query per request (C511), or one per
 * PAGE_MAP_CACHE_TTL_MS when PAGE_MAP_CACHE=1 (bridge-page-map-cache.mjs). With `withMeta`,
 * the same query also carries each page's owner and visibility for the private-page grant
 * rule (X1); otherwise pageMeta is null. Both maps are read-only.
 */
async function parentMapForWorkspace(workspaceId, config, fetchImpl, withMeta) {
	return pageMapCache.get({ baasUrl: config.baasUrl, workspaceId, withMeta }, () => readParentMap(workspaceId, config, fetchImpl, withMeta));
}

async function readParentMap(workspaceId, config, fetchImpl, withMeta) {
	let rows;
	try {
		rows = await listWorkspacePageRefs(workspaceId, config, fetchImpl, withMeta);
	} catch {
		throw pageAccessUnavailable();
	}
	if (!Array.isArray(rows)) throw pageAccessUnavailable();
	if (rows.length > PAGE_ACCESS_MAX_PAGES) throw pageAccessUnavailable();
	const parentOf = new Map();
	const pageMeta = withMeta ? new Map() : null;
	for (const row of rows) {
		const id = typeof row?.id === 'string' ? row.id.toLowerCase() : '';
		if (!id) continue;
		parentOf.set(id, row.parent_page_id ? String(row.parent_page_id).toLowerCase() : null);
		pageMeta?.set(id, { owner_id: row.owner_id ?? null, visibility: row.visibility ?? null });
	}
	return { parentOf, pageMeta };
}

/** Every page rule of the workspace, grouped by lower-case page id ('' = workspace-wide), one query. */
async function rulesByPageForWorkspace(store, config, workspaceId) {
	const rows = await store.listForWorkspace(config, workspaceId).catch(() => {
		throw pageAccessUnavailable();
	});
	const rulesByPage = new Map();
	for (const rule of Array.isArray(rows) ? rows : []) {
		const key = rule?.resource_id == null ? '' : String(rule.resource_id).toLowerCase();
		if (!rulesByPage.has(key)) rulesByPage.set(key, []);
		rulesByPage.get(key).push(rule);
	}
	return rulesByPage;
}

/** The caller's members row, or the owner's synthetic one (C557 parenthetical: the workspace owner keeps access without a member row). */
async function ownerAwareMemberRow(authContext, workspaceId, config, fetchImpl) {
	const memberRow = await workspaceMemberRow(authContext.userId, workspaceId, config, fetchImpl).catch(() => {
		throw pageAccessUnavailable();
	});
	if (memberRow) return memberRow;
	const owner = await workspaceOwnerOf(workspaceId, config, fetchImpl).catch(() => null);
	return sameId(owner, authContext.userId) ? { role: 'owner', permissions: ['create', 'read', 'update', 'delete', 'admin'] } : null;
}

/**
 * One workspace's access map: the membership row, every rule, and — only when the
 * workspace has a rule — the parent map. A workspace with no rule of its own can never
 * hide a page through inheritance, so it skips the ~1 MB id → parent read entirely. A
 * broken rules read is a 503; a broken parent read (when needed) is a 503 too.
 */
async function pageAccessEntry(authContext, workspaceId, config, fetchImpl, memberFor = null, { forceMeta = false } = {}) {
	const store = createShareRuleStore({ fetchImpl });
	// memberFor: a request that already reads the caller's membership (collab events) hands
	// it in so it is read once; it already applies the workspace-owner fallback below.
	const [rulesByPage, member] = await Promise.all([
		rulesByPageForWorkspace(store, config, workspaceId),
		memberFor
			? memberFor(workspaceId).catch(() => { throw pageAccessUnavailable(); })
			: ownerAwareMemberRow(authContext, workspaceId, config, fetchImpl),
	]);
	const allRules = [...rulesByPage.values()].flat();
	// No rule: the ancestor chain cannot change any answer, and parentOf/pageMeta stay null.
	// pageMeta only decides how far a GRANT reaches (X1), so a deny-only workspace skips its
	// two columns: +72% payload on the largest live workspace (8735 pages, 2026-10-28).
	// The inherited rule read asks for it anyway (C604): a deny-only workspace still answers
	// `reaches`, which needs each ancestor's owner and visibility.
	const withMeta = forceMeta || allRules.some((rule) => rule?.permission !== 'no_access');
	const { parentOf, pageMeta } = rulesByPage.size > 0
		? await parentMapForWorkspace(workspaceId, config, fetchImpl, withMeta)
		: { parentOf: null, pageMeta: null };
	const teamIds = member ? await teamIdsWhenRuled(store, config, workspaceId, authContext.userId, [allRules]) : null;
	const attributes = member ? await attributesWhenRuled(store, config, workspaceId, authContext.userId, [allRules]) : null;
	return { member, rulesByPage, parentOf, pageMeta, teamIds, attributes };
}

/**
 * The per-request loader: at most ONE rules read and ONE parent read per workspace, shared
 * by every row of that workspace in this request (C511). It caches by workspace id only for
 * the life of the request; nothing crosses requests.
 * `forceMeta` is for the share-rule read's `inherited` answer (C604): it needs each
 * ancestor's owner/visibility even in a workspace whose rules are all denies.
 */
export function createPageAccessLoader(authContext, config, fetchImpl, memberFor = null, { forceMeta = false } = {}) {
	const entries = new Map();
	return {
		entryFor(workspaceId) {
			const key = String(workspaceId).toLowerCase();
			if (!entries.has(key)) entries.set(key, pageAccessEntry(authContext, key, config, fetchImpl, memberFor, { forceMeta }));
			return entries.get(key);
		},
	};
}

/** The level of one row under an already-loaded access map. */
export function pageLevelFor(entry, row, userId) {
	if (!entry) return 'none';
	return pageAccessLevel({
		row, userId, member: entry.member,
		rulesByPage: entry.rulesByPage, parentOf: entry.parentOf, pageMeta: entry.pageMeta, teamIds: entry.teamIds, attributes: entry.attributes,
	});
}

/** The rule-driven level of one row under an already-loaded access map (null: no rule). */
function pageRuleLevelFor(entry, row, userId) {
	if (!entry) return 'none';
	return pageRuleLevel({
		row, userId, member: entry.member,
		rulesByPage: entry.rulesByPage, parentOf: entry.parentOf, pageMeta: entry.pageMeta, teamIds: entry.teamIds, attributes: entry.attributes,
	});
}

/** The level of one row, loading its workspace's access map once. */
async function pageLevelForRow(row, authContext, loader) {
	if (!row || !row.workspace_id) return 'none';
	return pageLevelFor(await loader.entryFor(row.workspace_id), row, authContext.userId);
}

/**
 * The rows of a page surface the caller may read, with inheritance applied. Rows are
 * grouped by workspace so each workspace costs one rules read and one parent read.
 */
async function filterPageRowsForAccess(rows, authContext, loader) {
	if (!Array.isArray(rows) || rows.length === 0) return [];
	const workspaceIds = [...new Set(rows.map((row) => String(row?.workspace_id ?? '').toLowerCase()).filter(Boolean))];
	const entries = new Map();
	await Promise.all(workspaceIds.map(async (workspaceId) => {
		entries.set(workspaceId, await loader.entryFor(workspaceId));
	}));
	return rows.filter((row) => {
		const entry = entries.get(String(row?.workspace_id ?? '').toLowerCase());
		return entry !== undefined && pageLevelFor(entry, row, authContext.userId) !== 'none';
	});
}

/** `(rows, session, requestConfig?) => readable rows`: the page-access filter handed to the
 *  surfaces that read their own page rows (feed, profile, recs, reports, the agent). */
export function pageAccessFilterFor(config, fetchImpl) {
	return (rows, session, requestConfig = config) =>
		filterPageRowsForAccess(rows, session, createPageAccessLoader(session, requestConfig, fetchImpl));
}

/**
 * The caller's team ids, read once per request and only when a rule names a team (no team
 * rule, no extra read). A failed read stays null, which the evaluator treats as fail closed.
 * Caveat: it trusts the rule lists already read; when none names a team, null is returned
 * and never consulted.
 */
async function teamIdsWhenRuled(store, config, workspaceId, userId, ruleLists) {
	const ruled = ruleLists.some((list) => (list ?? []).some((rule) => rule?.target?.type === 'team'));
	return ruled ? store.teamIdsFor(config, workspaceId, userId) : null;
}

async function attributesWhenRuled(store, config, workspaceId, userId, ruleLists) {
	const ruled = ruleLists.some((list) => (list ?? []).some((rule) => rule?.target?.type === 'attribute'));
	return ruled ? store.attributesFor(config, workspaceId, userId) : null;
}

/** osionos_workspace_members row for (user, workspace) — org/teamspace membership. */
async function workspaceMemberRow(userId, workspaceId, config, fetchImpl) {
	const query = postgrestQuery({
		workspace_id: `eq.${workspaceId}`,
		user_id: `eq.${userId}`,
		select: 'role,permissions',
		limit: '1',
	});
	const rows = await baasRest(config, fetchImpl, `osionos_workspace_members?${query}`);
	return Array.isArray(rows) ? rows[0] ?? null : null;
}

/** The owner_id of one workspace (null on a failed/missing read). */
async function workspaceOwnerOf(workspaceId, config, fetchImpl) {
	const rows = await baasRest(config, fetchImpl, `osionos_workspaces?id=eq.${requireUuid(workspaceId, 'workspaceId')}&select=owner_id&limit=1`);
	return Array.isArray(rows) ? rows[0]?.owner_id ?? null : null;
}

/**
 * F-503: why a membership read became "could not be verified", as one masked line naming the
 * error and its undici cause by name and code; the message is the bridge's or the BaaS's
 * error text, never a header, so no token reaches the log.
 */
function logMembershipCause(site, error) {
	const field = (value) => (value === undefined || value === null || value === '' ? '-' : String(value));
	const inner = error?.cause;
	logUpstream(503, `membership cause site=${site} name=${field(error?.name)} code=${field(error?.code ?? inner?.code)} inner=${field(inner?.name)} status=${field(error?.status)} upstream=${field(error?.upstreamStatus)} message=${String(error?.message ?? '').slice(0, 200)}`);
}

/**
 * The caller's own membership in a workspace their app token already lists. Asks the same
 * RPC the workspace list uses, narrowed to that one id, and never falls back to the
 * token's scope: a permission check must refuse when membership cannot be read, where a
 * listing may still show what the token says.
 */
async function sessionWorkspaceMember(userId, workspaceId, config, fetchImpl) {
	if (!config.baasUrl || !config.serviceKey) {
		// Ponytail: with no BaaS configured there are no member rows to protect (local
		// dev, tests without a backend); the token's workspaces are trusted as they are today.
		return { role: 'owner', permissions: ['create', 'read', 'update', 'delete', 'admin'] };
	}
	let rows;
	try {
		rows = await baasRest(config, fetchImpl, 'rpc/osionos_bridge_list_workspaces', {
			method: 'POST',
			idempotent: true,
			body: { p_user_id: userId, p_workspace_ids: [workspaceId] },
		});
	} catch (error) {
		logMembershipCause('session-member', error);
		throw Object.assign(new Error('Workspace access could not be verified.', { cause: error }), { status: 503 });
	}
	if (!Array.isArray(rows)) return null;
	const row = rows.find((candidate) => sameId(candidate.workspace_id, workspaceId));
	return row ? { role: row.workspace_role, permissions: row.permissions } : null;
}

/**
 * The decision half of requireWorkspaceAccess, given the caller's members row (null when
 * they have none): refuses with the message of the branch the workspace is reached by, or
 * returns the access context. A workspace the app token lists is a "permission denied", one
 * it does not list is "not scoped" — whoever read the row, so the statements that read it
 * together with the pages answer the same words.
 */
function workspaceAccessContext(authContext, workspaceId, member, permission) {
	if (!member || !memberHasPermission(member, normalizePermission(permission))) {
		const isTokenWorkspace = authContext.workspaceIds.includes(workspaceId);
		throw Object.assign(new Error(isTokenWorkspace ? 'Workspace permission denied.' : 'App session is not scoped to this workspace.'), { status: 403 });
	}
	return {
		...authContext,
		workspaceId,
		role: safeText(member.role, 16),
		permissions: Array.isArray(member.permissions) ? member.permissions.filter((item) => typeof item === 'string') : [],
	};
}

/**
 * The caller's members row in `workspaceId`, or null. A workspace the token lists is asked of
 * the RPC (an unreadable answer is a 503); any other is asked of the members table (an
 * unreadable answer is a miss: deny on any miss). Org/teamspace membership lives in
 * osionos_workspace_members — the app token only carries the user's PRIVATE workspace.
 */
async function readCallerMembership(authContext, workspaceId, config, fetchImpl) {
	if (authContext.workspaceIds.includes(workspaceId)) {
		return { member: await sessionWorkspaceMember(authContext.userId, workspaceId, config, fetchImpl), tableError: null };
	}
	try {
		return { member: await workspaceMemberRow(authContext.userId, workspaceId, config, fetchImpl), tableError: null };
	} catch (tableError) {
		return { member: null, tableError };
	}
}

/** C557 parenthetical: the workspace owner keeps access even without a member row. */
async function withOwnerFallback(member, authContext, workspaceId, config, fetchImpl) {
	if (member) return member;
	const owner = await workspaceOwnerOf(workspaceId, config, fetchImpl).catch(() => null);
	return sameId(owner, authContext.userId) ? { role: 'owner', permissions: ['create', 'read', 'update', 'delete', 'admin'] } : null;
}

async function callerWorkspaceMember(authContext, workspaceId, config, fetchImpl) {
	const { member } = await readCallerMembership(authContext, workspaceId, config, fetchImpl);
	return withOwnerFallback(member, authContext, workspaceId, config, fetchImpl);
}

export async function requireWorkspaceAccess(request, workspaceId, permission, config, fetchImpl = fetch) {
	const normalizedWorkspaceId = requireUuid(workspaceId, 'workspaceId');
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const member = await callerWorkspaceMember(authContext, normalizedWorkspaceId, config, fetchImpl);
	return workspaceAccessContext(authContext, normalizedWorkspaceId, member, permission);
}

async function fetchPageRow(pageId, config, fetchImpl) {
	const id = requireUuid(pageId, 'pageId');
	const query = postgrestQuery({ id: `eq.${id}`, select: '*', limit: '1' });
	const rows = await baasRest(config, fetchImpl, `osionos_pages?${query}`);
	return Array.isArray(rows) ? rows[0] ?? null : null;
}

/**
 * A page row together with the caller's own row in its workspace's members, in ONE statement
 * (pages -> workspace -> members, the member embed filtered to `userId`): the permission and
 * the page are read from one snapshot, and a non-owner read is one BaaS call. The member is
 * found by user_id, never by position: should the nested filter ever not apply, the array
 * holds every member and the first of them is not the caller. `row` has the embed removed.
 */
async function fetchPageRowWithMember(pageId, userId, config, fetchImpl) {
	const id = requireUuid(pageId, 'pageId');
	const query = postgrestQuery({
		id: `eq.${id}`,
		select: '*,workspace:osionos_workspaces!workspace_id(members:osionos_workspace_members!workspace_id(user_id,role,permissions))',
		'workspace.members.user_id': `eq.${userId}`,
		limit: '1',
	});
	const rows = await baasRest(config, fetchImpl, `osionos_pages?${query}`);
	if (!Array.isArray(rows) || !rows[0]) return { row: null, member: null };
	const { workspace, ...row } = rows[0];
	const members = Array.isArray(workspace?.members) ? workspace.members : [];
	return { row, member: members.find((candidate) => sameId(candidate?.user_id, userId)) ?? null };
}

async function fetchPageRowIfUuid(pageId, config, fetchImpl) {
	if (!UUID_REGEX.test(pageId)) return null;
	return fetchPageRow(pageId, config, fetchImpl);
}

// Auth/cascade-only page row for handlePageUpdate/handlePageDelete — every existing.<col>
// those paths dereference (the read check, requireReadablePage: owner_id/visibility/
// collaborators; the write decision: owner_id/properties/collaborators;
// ownerOrWorkspaceAccess: owner_id/workspace_id; the workspace-change guard:
// workspace_id; withoutForeignSharingChanges: owner_id/visibility/collaborators/
// workspace_id; handlePageArchiveCascade: id/workspace_id; withoutUnreachableParent:
// parent_page_id; the append route: archived_at), and nothing else. Skips the heavy
// content JSONB + search_doc tsvector that fetchPageRow's select:'*' pulls.
const PAGE_AUTH_SELECT = 'id,owner_id,workspace_id,visibility,properties,collaborators,parent_page_id,archived_at';

async function fetchPageAuthRow(pageId, config, fetchImpl) {
	const id = requireUuid(pageId, 'pageId');
	const query = postgrestQuery({ id: `eq.${id}`, select: PAGE_AUTH_SELECT, limit: '1' });
	const rows = await baasRest(config, fetchImpl, `osionos_pages?${query}`);
	return Array.isArray(rows) ? rows[0] ?? null : null;
}

async function fetchPageConfigRow(pageId, userId, config, fetchImpl) {
	const query = postgrestQuery({
		page_id: `eq.${requirePageReference(pageId)}`,
		user_id: `eq.${requireUuid(userId, 'userId')}`,
		select: 'config,updated_at',
		limit: '1',
	});
	const rows = await baasRest(config, fetchImpl, `osionos_page_configurations?${query}`);
	return Array.isArray(rows) ? rows[0] ?? null : null;
}

function pageOwnerContext(token, row) {
	return { ...token, workspaceId: row.workspace_id, role: 'owner', permissions: ['create', 'read', 'update', 'delete'] };
}

/**
 * A page the caller's OWNER may access, even when the workspace-membership gate
 * would deny — e.g. a record-note that landed in a read-only seed workspace the
 * user reaches via the MOUNT but not via that workspace's page role. `owner_id` is
 * server-stamped, so this never widens cross-user access. A non-owner outside the
 * page's workspace gets the 404 of a missing id (C101/C136): a 403 would confirm the
 * page exists. A member lacking `permission` is told 403.
 * `knownMember` is the membership the caller already read (undefined: read it here).
 * Caveat: a hidden page costs one BaaS call more than a missing id (the members
 * lookup), so the two differ in timing, not in status or body.
 */
async function ownerOrWorkspaceAccess(request, row, permission, config, fetchImpl = fetch, knownMember) {
	const token = verifyAppSessionToken(bearerToken(request), config);
	const workspaceId = requireUuid(row.workspace_id, 'workspaceId');
	const member = knownMember === undefined
		? await callerWorkspaceMember(token, workspaceId, config, fetchImpl)
		: knownMember;
	// C557: the page owner's exemption needs a live membership (the marketplace has none).
	// A page whose owner left the workspace is the non-member case: the 404 of a missing id.
	if (sameId(row.owner_id, token.userId)) {
		if (!ownerHoldsPage(row, token.userId, member)) throw pageNotFound();
		return pageOwnerContext(token, row);
	}
	if (!member) throw pageNotFound();
	return workspaceAccessContext(token, workspaceId, member, permission);
}

/**
 * The direct PATCH/DELETE route's decision for `row` as a boolean: readable, then owned
 * by the caller or reached through `memberAccess` (the caller's own membership holding
 * the route's permission; null when they lack it), then mayModifyPage. `member` is
 * proven by the caller: an owner who left the workspace is not a member (C557).
 */
function mayMutatePage(row, userId, memberAccess, member = false) {
	if (!canReadPageRow(row, userId)) return false;
	if (sameId(row.owner_id, userId)) return ownerHoldsPage(row, userId, member) || memberAccess !== null;
	return memberAccess !== null && mayModifyPage(row, memberAccess);
}

/**
 * The page write rule (PATCH/DELETE): what the routes enforce, as one predicate. O(c), c = collaborators.
 * `rules` are the share rules for the page (scripts/bridge-share-rules.mjs): a can_edit
 * rule grants the write the membership did not carry, a no_access rule takes it away.
 */
export function canWritePageRow(row, userId, member, permission, rules = null, teamIds = null, attributes = null) {
	// C557: the page owner keeps the write only while still a member of the workspace.
	if (sameId(row?.owner_id, userId)) return ownerHoldsPage(row, userId, member);
	const level = bestShareLevel(rules ?? [], { userId, role: member?.role, workspaceId: row?.workspace_id, teamIds, attributes }, row?.id);
	// C558: a share rule below can_edit is an explicit refusal, independent of the read
	// gate. Without this, a can_view/can_comment rule fell through to the membership's
	// update permission and granted the write the rule meant to withhold. `null` means
	// no rule matched at all: membership decides.
	if (level !== null && !shareGrantsWrite(level)) return false;
	if (!canReadPageRow(row, userId) && !shareGrantsRead(level)) return false;
	if (shareGrantsWrite(level)) return true;
	return memberHasPermission(member, permission)
		&& mayModifyPage(row, { ...member, userId }, level);
}

/**
 * A page the caller may READ, with their access context — or the SAME 404 a missing id
 * gets, so another member's private page, or any page of a workspace the caller is not
 * in (C134), is indistinguishable from a nonexistent one. Readability and membership
 * are decided before the permission gate for that reason: a viewer asking for 'update'
 * on a private page must not get a 403 confirming that it exists. A member lacking
 * `permission` is told 403.
 *
 * The share rules for the page are read here (one listForPage call per request): a
 * no_access rule hides the page from everyone but its owner and the workspace
 * owner/admin, and a can_view rule makes a page the base rule refuses readable.
 */
export async function readablePageAccess(request, pageId, permission, config, fetchImpl) {
	const token = verifyAppSessionToken(bearerToken(request), config);
	const { row: found, member: rawMember } = await fetchPageRowWithMember(pageId, token.userId, config, fetchImpl);
	if (!found) throw pageNotFound();
	let member = rawMember;
	// C557 parenthetical: the workspace owner keeps access even without a member row —
	// but only the page's owner needs this check, so a non-owner hidden page costs no
	// extra read (C134: hidden and missing pages must be indistinguishable by call count).
	if (!member && sameId(found.owner_id, token.userId)) {
		const wsOwner = await workspaceOwnerOf(found.workspace_id, config, fetchImpl).catch(() => null);
		if (sameId(wsOwner, token.userId)) member = { role: 'owner', permissions: ['create', 'read', 'update', 'delete', 'admin'] };
	}
	// C557: the page owner's exemption holds only while they still belong to the workspace
	// (or are the workspace owner, or the page sits in the memberless marketplace).
	if (sameId(found.owner_id, token.userId)) {
		if (!ownerHoldsPage(found, token.userId, member)) throw pageNotFound();
		return { authContext: pageOwnerContext(token, found), row: found };
	}
	if (!member) throw pageNotFound();
	const workspaceId = requireUuid(found.workspace_id, 'workspaceId');
	const role = safeText(member.role, 16);
	// The workspace owner/admin keep their access whatever the rules say, so they never
	// pay for the access map. Every other caller goes through the ONE decision (C510-C512).
	const level = role === 'owner' || role === 'admin'
		? null
		: pageLevelFor(await createPageAccessLoader(token, config, fetchImpl).entryFor(workspaceId), found, token.userId);
	const row = requireReadablePage(found, token.userId, level);
	return { authContext: workspaceAccessContext(token, workspaceId, member, permission), row };
}

/** The one answer for every parent a page may not be nested under, whatever the reason. */
function parentPageNotFound() {
	return Object.assign(new Error('Parent page not found.'), { status: 404 });
}

/**
 * The reads canNestUnder answers from, all started at once (PC12: every serial BaaS round trip
 * is ~10 ms live). `hint` is the workspace the parent most likely lives in and `member` the
 * caller's row there, already being read; its access entry is read speculatively and reused
 * only when the parent's workspace matches. Unused reads are dropped without an unhandled
 * rejection; a used one rejects exactly where the serial read did.
 */
function nestReads(authContext, parentPageId, config, fetchImpl, hint = null, member = null) {
	const reads = {
		hint, member,
		parent: fetchPageAuthRow(parentPageId, config, fetchImpl),
		memberIds: memberWorkspaceIds(authContext.userId, config, fetchImpl),
		entry: hint === null ? null : createPageAccessLoader(authContext, config, fetchImpl).entryFor(hint),
	};
	for (const read of [reads.parent, reads.entry]) read?.catch(() => {});
	return reads;
}

/**
 * Whether the caller may nest a page under `parentPageId` (C552): it exists, they read
 * it as a member of its workspace, and they may WRITE it — an inherited rule below
 * can_edit refuses, and with no rule the membership's update permission decides.
 * `authContext`: userId + workspaceIds; `reads`: nestReads(...). Both reads run whatever the parent is, so a
 * missing parent costs the same calls as an unreadable one.
 */
async function canNestUnder(authContext, reads, config, fetchImpl) {
	const [parent, memberIds] = await Promise.all([reads.parent, reads.memberIds]);
	if (!parent || !canReadPageRowAsMember(parent, authContext.userId, [...authContext.workspaceIds, ...memberIds])) return false;
	const workspaceId = requireUuid(parent.workspace_id, 'workspaceId');
	const isHinted = reads.hint !== null && sameId(workspaceId, reads.hint);
	const member = await (isHinted ? reads.member : callerWorkspaceMember(authContext, workspaceId, config, fetchImpl));
	if (!member && !ownerHoldsPage(parent, authContext.userId, member)) return false; // C557: an ex-member owner is the non-member case
	const entry = await (isHinted ? reads.entry : createPageAccessLoader(authContext, config, fetchImpl).entryFor(workspaceId));
	const ruleLevel = pageRuleLevelFor(entry, parent, authContext.userId);
	if (ruleLevel !== null) return shareGrantsWrite(ruleLevel);
	return canWritePageRow(parent, authContext.userId, member, 'update', [], entry.teamIds, entry.attributes);
}

const MAX_PARENT_DEPTH = 64;

/**
 * Whether `targetId` is `pageId` or below it, following parent_page_id upward (a cycle
 * already stored above the target ends the walk at the first repeated id).
 * Ponytail: gives up after MAX_PARENT_DEPTH hops and answers true, so a move under a
 * page nested more than 64 levels deep is refused even when it would form no cycle.
 */
async function isInSubtreeOf(targetId, pageId, config, fetchImpl) {
	const seen = new Set();
	for (let id = targetId; id && !seen.has(id.toLowerCase());) {
		if (sameId(id, pageId) || seen.size === MAX_PARENT_DEPTH) return true;
		seen.add(id.toLowerCase());
		id = (await fetchPageAuthRow(id, config, fetchImpl))?.parent_page_id;
	}
	return false;
}

/**
 * A page PATCH minus a parentPageId that would form a cycle (added to `ignored`). A
 * parent the caller may not nest under is the 404 of a missing parent (C552), not a
 * silently dropped field. Checked only when it MOVES the page: the outbox resends the
 * stored parent on every edit, and a member may edit a page whose parent they cannot read.
 */
async function withoutUnreachableParent({ payload, ignored }, existing, authContext, config, fetchImpl) {
	const target = optionalUuid(payload.parentPageId, 'parentPageId');
	if (!target || sameId(target, existing.parent_page_id)) return { payload, ignored };
	if (!await canNestUnder(authContext, nestReads(authContext, target, config, fetchImpl), config, fetchImpl)) throw parentPageNotFound();
	if (!await isInSubtreeOf(target, existing.id, config, fetchImpl)) return { payload, ignored };
	const kept = { ...payload };
	delete kept.parentPageId;
	return { payload: kept, ignored: [...ignored, 'parentPageId'] };
}

/**
 * `row` when the caller may read it; otherwise the SAME 404 a missing id gets.
 * `level` is the share level the rules give the caller: a can_view rule makes a page the
 * base rule refuses readable, and a no_access rule hides the page — from the read path
 * AND from the write path, so a denied page answers exactly like a missing id and never
 * confirms that it exists.
 */
function requireReadablePage(row, userId, level = null) {
	if (!row) throw pageNotFound();
	// 'none' is pageAccessLevel's explicit refusal (deny on this page or an ancestor,
	// broken parent chain, or no visibility rule that reads): the same 404 a missing id gets.
	if (level === 'none' || shareDenies(level)) throw pageNotFound();
	if (!canReadPageRow(row, userId) && !shareGrantsRead(level)) throw pageNotFound();
	return row;
}

/** The one answer for a page the caller may not act on: the same 404 a missing id gets. */
function pageNotFound() {
	return Object.assign(new Error('Page not found.'), { status: 404 });
}

/**
 * The write context of one page: the row, the caller's membership in its workspace and
 * the share level the rules give them. The page owner and the workspace owner/admin keep
 * their access whatever the rules say, so they never pay for the rules read.
 * A caller who is not a member of the page's workspace gets the 404 of a missing id.
 */
async function pageWriteContext(request, pageId, config, fetchImpl, access = null) {
	const token = verifyAppSessionToken(bearerToken(request), config);
	const row = await (access ? access.pageRow(pageId) : fetchPageAuthRow(pageId, config, fetchImpl));
	if (!row) throw pageNotFound();
	const workspaceId = requireUuid(row.workspace_id, 'workspaceId');
	// C557: the page owner keeps their write only while still a member of the workspace.
	const member = await (access ? access.member(workspaceId) : callerWorkspaceMember(token, workspaceId, config, fetchImpl));
	if (ownerHoldsPage(row, token.userId, member)) return { token, row, member, workspaceId, owner: true, level: null, ruleLevel: null };
	if (!member) throw pageNotFound();
	const role = safeText(member.role, 16);
	const exempt = role === 'owner' || role === 'admin';
	const entry = exempt ? null : await (access ? access.loader : createPageAccessLoader(token, config, fetchImpl)).entryFor(workspaceId);
	const level = exempt ? null : pageLevelFor(entry, row, token.userId);
	const ruleLevel = exempt ? null : pageRuleLevelFor(entry, row, token.userId);
	return { token, row, member, workspaceId, owner: false, level, ruleLevel };
}

/**
 * The write decision for one page: the page owner keeps their access, a can_edit rule
 * grants the write the membership did not carry, and the base rule (the route's
 * permission plus the page rule) decides the rest. A no_access rule never reaches here:
 * the read gate answers it as a missing id, so a denied page is a 404 on the write path
 * too — it must not confirm that the page exists.
 */
function requirePageWrite(context, permission) {
	// C558: a rule-driven level below can_edit denies explicitly, independent of the read
	// gate ('none' included). A page the exemptions or the visibility default decided has
	// ruleLevel null, so membership's own update permission still decides it.
	if (context.ruleLevel !== null && !shareGrantsWrite(context.ruleLevel)) throw pageWriteDenied();
	// Decide through the one shared predicate (canWritePageRow), so the rule logic
	// lives in a single place. A rule level is replayed as a single rule so
	// bestShareLevel reproduces it; null means "no rule".
	const syntheticRules = context.ruleLevel !== null
		? [{ resource_type: 'page', resource_id: context.row?.id, target: { type: 'user', userId: context.token.userId }, permission: context.ruleLevel }]
		: [];
	if (!canWritePageRow(context.row, context.token.userId, context.member, permission, syntheticRules)) throw pageWriteDenied();
}

/**
 * The caller's standing on a page for the #228 discussion routes: the read gate first
 * (the 404 of a missing id), then `canWrite` — the page PATCH's gate, so accept agrees
 * with it (C8, C9) — and `level`. pageLevelFor alone answers can_view for every member
 * when no share rule decides the page, which would refuse a member who may edit it, so
 * the rule's level wins when there is one, else the write gate: can_edit or can_view.
 */
export async function pageDiscussionAccess(request, pageId, config, fetchImpl) {
	const context = await pageWriteContext(request, pageId, config, fetchImpl);
	if (!context.owner) requireReadablePage(context.row, context.token.userId, context.level);
	let canWrite = true;
	try {
		requirePageWrite(context, 'update');
	} catch (error) {
		if (error?.status !== 403) throw error;
		canWrite = false;
	}
	const exempt = context.owner || context.level === null;
	const level = exempt ? 'full_access' : (context.ruleLevel ?? (canWrite ? 'can_edit' : 'can_view'));
	return { row: context.row, level, canWrite };
}

/**
 * The reads one collaboration event shares between its page-level check and its blocks
 * authorisation: the page row, the caller's membership and the share-rule map, each read
 * once. `scope` is created per request by the collab handler and dropped with it; nothing
 * crosses requests. Without a scope (summon targets, token routes) callers read as before.
 */
function collabEventAccess(scope, config, fetchImpl) {
	if (!scope?.session) return null;
	scope.access ??= createCollabEventAccess(scope.session, config, fetchImpl);
	return scope.access;
}

function createCollabEventAccess(session, config, fetchImpl) {
	const rows = new Map();
	const members = new Map();
	const once = (cache, key, read) => {
		if (!cache.has(key)) cache.set(key, read());
		return cache.get(key);
	};
	// One raw read; a members-table failure is a miss for the write context (as before) but
	// a 503 for the page-level loader (as before): each consumer applies its own policy.
	const raw = (workspaceId) => once(members, String(workspaceId).toLowerCase(), () => readCallerMembership(session, workspaceId, config, fetchImpl));
	const member = async (workspaceId) => withOwnerFallback((await raw(workspaceId)).member, session, workspaceId, config, fetchImpl);
	const strictMember = async (workspaceId) => {
		const { member: row, tableError } = await raw(workspaceId);
		if (tableError) throw tableError;
		return withOwnerFallback(row, session, workspaceId, config, fetchImpl);
	};
	// The level read starts before the route's membership verdict; a caller with no row
	// is refused by that verdict, so its read stops here instead of fetching the
	// workspace's parent map (~1 MB) for a request that is already a 403.
	const memberOrStop = async (workspaceId) => {
		const row = await strictMember(workspaceId);
		if (!row) throw pageAccessUnavailable();
		return row;
	};
	return {
		pageRow: (pageId) => once(rows, String(pageId).toLowerCase(), () => fetchPageAuthRow(pageId, config, fetchImpl)),
		member,
		loader: createPageAccessLoader(session, config, fetchImpl, memberOrStop),
	};
}

/**
 * Access for a page-scoped side route (config, actions, translate). A page the caller
 * cannot read, or reaches only from outside its workspace, takes the missing-page path:
 * the same answer as a random id, scoped to the caller's own workspace, so nothing is
 * written under the page's workspace. A page a no_access rule hides takes that path too
 * — and answers the 404 of a missing id, writing nothing.
 */
async function requirePageScopeAccess(request, pageId, payload, permission, config, fetchImpl = fetch) {
	const normalizedPageId = requirePageReference(pageId);
	const tokenContext = verifyAppSessionToken(bearerToken(request), config);
	const found = await fetchPageRowIfUuid(normalizedPageId, config, fetchImpl);
	const member = found
		? await callerWorkspaceMember(tokenContext, found.workspace_id, config, fetchImpl)
		: null;
	const role = safeText(member?.role, 16);
	// The page owner and the workspace owner/admin keep their access whatever the rules
	// say, so they never pay for the rules read — but only while still a member (C557).
	const exempt = Boolean(found) && (ownerHoldsPage(found, tokenContext.userId, member) || (Boolean(member) && (role === 'owner' || role === 'admin')));
	const level = found && !exempt
		? pageLevelFor(await createPageAccessLoader(tokenContext, config, fetchImpl).entryFor(found.workspace_id), found, tokenContext.userId)
		: null;
	const visibilityReadable = Boolean(found) && canReadPageRow(found, tokenContext.userId);
	// A rule-hidden page inside the caller's workspace is a 404 (it exists, the rule hides
	// it). A page refused only by its visibility, or by a missing membership, takes the
	// missing-page path instead: these side routes answer a missing id without confirming
	// that the page exists, and a refused page must look exactly the same.
	if (member && visibilityReadable && (level === 'none' || shareDenies(level))) throw pageNotFound();
	const row = found && (visibilityReadable || shareGrantsRead(level)) ? found : null;
	const pageAccess = row && await ownerOrWorkspaceAccess(request, row, permission, config, fetchImpl, member).catch((error) => {
		if (error?.status === 404) return null;
		throw error;
	});
	if (pageAccess) return { pageId: normalizedPageId, workspaceId: row.workspace_id, authContext: pageAccess, row };

	const requestedWorkspaceId = UUID_REGEX.test(String(payload?.workspaceId ?? '')) ? String(payload.workspaceId) : '';
	const workspaceId = requestedWorkspaceId && tokenContext.workspaceIds.includes(requestedWorkspaceId)
		? requestedWorkspaceId
		: tokenContext.workspaceIds[0];
	const authContext = await requireWorkspaceAccess(request, workspaceId, permission, config, fetchImpl);
	return { pageId: normalizedPageId, workspaceId, authContext, row: null };
}

// Every field pageRowToEntry reads EXCEPT the heavy `content` JSONB (and the
// generated search_doc tsvector `select:'*'` also pulls). Used for the bulk
// /api/pages/all hydrate so a workspace boot ships metadata, not ~1MB of blocks;
// content then loads lazily per page on open (fetchPageContent). `version` rides along
// (#82) so a hydrate learns another device's write without a clock comparison; it names
// the column, so the list needs groot's osionos-page-version-migration.sql applied. It names
// cover_height,cover_width too, so it also needs osionos-page-cover-size-migration.sql: a
// backend without those columns fails every /api/pages/all.
const PAGE_LIST_SELECT = 'id,title,icon,cover,cover_position,cover_height,cover_width,updated_at,created_at,workspace_id,owner_id,visibility,collaborators,parent_page_id,sort_order,database_id,archived_at,properties,surface,is_template,is_default_template,template_surface,recurrence,version';

// One chunk of the workspace-wide scan: small enough that no single response is the whole
// workspace, large enough that an ordinary one is answered in a couple of requests.
// Ponytail: 200 rows is sized for the commonest page, so a workspace of very large pages
// still puts 200 of them in one chunk (too high by exactly that workspace's page size).
const PAGE_LIST_CHUNK = 200;

// The whole-workspace page read has to fit in PostgREST's memory alongside the rest of the
// server, so the paths that need `content` answer 413 past this instead of asking for a
// response no shared process can hold. 8,725 pages answered 57.9 MB in one response.
// 16 MiB: one read holds ~3.9x its JSON in heap (~127 MiB at a 32 MiB cap), and two
// concurrent reads must fit the ~259 MiB heap of a 512 MiB container.
// Ponytail: the ~3.9x ratio is an estimate from synthetic rows, so heavier real rows
// overshoot the heap it predicts (too low by that row shape's overhead).
// Ponytail: the total counts rows already read, so the bytes held when the 413 is raised
// can exceed the cap by up to one chunk (too low by at most that chunk).
const PAGE_LIST_MAX_BYTES = 16 * 1024 * 1024;

/** The page filters a list can carry, as PostgREST params of the `osionos_pages` being read. */
function pageFilterParams(filters, idCursor) {
	return {
		database_id: nullablePostgrestFilter(filters.databaseId),
		parent_page_id: nullablePostgrestFilter(filters.parentPageId, (value) => requireUuid(value, 'parentPageId')),
		surface: filters.surface ? `eq.${filters.surface}` : undefined,
		archived_at: nullablePostgrestFilter(filters.archivedAt),
		id: idCursor ? `gt.${idCursor}` : undefined,
	};
}

/** One page read. `select` is explicit at every call site: `'*'` and the metadata list cost
 *  very different amounts, and only the caller knows which shape this read has to answer. */
async function listPageRows(workspaceId, config, fetchImpl, filters = {}, select, window = {}) {
	return await baasRest(config, fetchImpl, `osionos_pages?${pageListQuery(workspaceId, filters, select, window)}`) ?? [];
}

function pageListQuery(workspaceId, filters, select, { order = 'updated_at.desc', limit, idCursor } = {}) {
	return postgrestQuery({
		workspace_id: `eq.${workspaceId}`,
		...pageFilterParams(filters, idCursor),
		select,
		order,
		limit: limit === undefined ? undefined : String(limit),
	});
}

// The id tiebreak makes the flat list's order total; the embed it replaced never had one.
const FULL_LIST_ORDER = 'updated_at.desc,id.asc';

/**
 * Every row of the workspace in ONE flat read: PostgREST casts each embed level to jsonb, so
 * the same rows embedded under the members row cost 196 ms against 55 ms flat (8,772 pages,
 * osionos#243). Flat, the read loses the embed's structure and has to prove itself instead:
 * an array (a body-less 2xx is not "no pages"), every row of this workspace (a dropped filter
 * would mix workspaces), and exactly the exact count (a db-max-rows cap truncates silently,
 * and the client's authoritative merge deletes what a full list omits). Otherwise a 502.
 * No `limit`: a limit without a refusal is the same silent truncation.
 */
async function listFullPageRows(workspaceId, select, config, fetchImpl) {
	const query = pageListQuery(workspaceId, {}, select, { order: FULL_LIST_ORDER });
	const response = await baasRestResponse(config, fetchImpl, `osionos_pages?${query}`, { prefer: 'count=exact' });
	const rows = await readBaasJson(response, { service: 'page list', empty: null, fail: baasFail });
	if (!Array.isArray(rows)) throw baasFail('The page list answered no row array.');
	if (countFromRange(response.headers.get('content-range')) !== rows.length) throw baasFail(`The page list answered ${rows.length} rows, not its exact count.`);
	if (!rows.every((row) => sameId(row?.workspace_id, workspaceId))) throw baasFail('The page list answered a row of another workspace.');
	return rows;
}

/**
 * The whole-workspace page read for the paths that need `content` (the filtered list, the
 * search fallback): the same rows `listPageRows` answers, walked in PAGE_LIST_CHUNK rows
 * keyed on `id`, so one oversized response never has to exist. Returns every row, sorted
 * as the unbounded read's `updated_at DESC` would have ordered them; past PAGE_LIST_MAX_BYTES
 * it answers 413 rather than a truncated list.
 */
async function listPageRowsInChunks(workspaceId, config, fetchImpl, filters, select) {
	return walkPageChunks((cursor) => listPageRows(workspaceId, config, fetchImpl, filters, select, { order: 'id.asc', limit: PAGE_LIST_CHUNK, idCursor: cursor }));
}

/** The keyset walk behind every chunked read: `readChunk(cursor)` answers the next PAGE_LIST_CHUNK rows after `cursor` in `id.asc` order. */
async function walkPageChunks(readChunk) {
	// Ponytail: each chunk is its own snapshot — a page created or edited mid-scan can be missed or seen twice; fine for this list, never for the /api/pages/all hydrate.
	// Ponytail: one chunk is at most PAGE_LIST_CHUNK x the largest row (268 MB at today's largest page); the byte cap bounds the total, not one chunk.
	const rows = [];
	let bytes = 0;
	let cursor;
	for (;;) {
		const chunk = await readChunk(cursor);
		bytes += Buffer.byteLength(JSON.stringify(chunk));
		if (bytes > PAGE_LIST_MAX_BYTES) {
			throw Object.assign(new Error(`Reading this workspace's pages reached ${bytes} bytes, over the ${PAGE_LIST_MAX_BYTES}-byte page-read cap. `
				+ 'Narrow the read with parentPageId or databaseId, or use /api/pages/all for the metadata-only list.'), { status: 413 });
		}
		rows.push(...chunk);
		if (chunk.length < PAGE_LIST_CHUNK) break;
		cursor = chunk[chunk.length - 1].id;
	}
	// `ORDER BY updated_at DESC, id ASC`: nulls first, as Postgres orders a DESC column, and
	// ids as raw strings so the tie order is the same order the keyset cursor walked.
	const stamp = (row) => row.updated_at ?? null;
	return rows.sort((left, right) => {
		const leftUpdated = stamp(left);
		const rightUpdated = stamp(right);
		if (leftUpdated === rightUpdated) return String(left.id) < String(right.id) ? -1 : String(left.id) > String(right.id) ? 1 : 0;
		if (leftUpdated === null) return -1;
		if (rightUpdated === null) return 1;
		return String(leftUpdated) > String(rightUpdated) ? -1 : 1;
	});
}

/**
 * The single anchor row of a members-anchored read: the one row for (userId, workspaceId),
 * or null. The statement filters on both, so anything else — no row, two rows, a row for
 * someone else — means the filter did not apply, and a row nobody can vouch for is no
 * membership. Compared here because the decision on it is the only authorization in front
 * of the pages that came back with it.
 */
function singleAnchorRow(rows, userId, workspaceId) {
	if (!Array.isArray(rows) || rows.length !== 1) return null;
	const [row] = rows;
	return sameId(row?.user_id, userId) && sameId(row?.workspace_id, workspaceId) ? row : null;
}

/**
 * One page-list read that also proves membership: the caller's members row for the workspace
 * with the workspace's pages embedded under it, in ONE statement (one SELECT, one snapshot),
 * so a membership change is seen by the very next request and nothing is read between the
 * check and the read. No row, a row that is not exactly (userId, workspaceId), or a row
 * without 'read' is the same 403 requireWorkspaceAccess answers. Only handlePageList reads
 * through here; the search and graph reads keep listPageRows.
 * `read`: { filters, select, order, limit, idCursor } of the page read, as listPageRows takes them.
 */
async function listMemberPageRows(token, workspaceId, read, config, fetchImpl) {
	const nested = (params) => Object.fromEntries(Object.entries(params).map(([key, value]) => [`workspace.pages.${key}`, value]));
	const anchor = await readMemberAnchor(token, workspaceId, {
		select: `,workspace:osionos_workspaces!workspace_id(pages:osionos_pages!workspace_id(${read.select}))`,
		params: nested({ ...pageFilterParams(read.filters, read.idCursor), order: read.order, limit: read.limit === undefined ? undefined : String(read.limit) }),
	}, config, fetchImpl);
	const pages = anchor?.workspace?.pages;
	workspaceAccessContext(token, workspaceId, Array.isArray(pages) ? anchor : null, 'read');
	return pages;
}

/**
 * The caller's members row in the workspace as singleAnchorRow vouches for it, or null.
 * `embed` ({ select, params }) rides a page read on the same statement; null reads the row alone.
 */
async function readMemberAnchor(token, workspaceId, embed, config, fetchImpl) {
	const query = postgrestQuery({
		user_id: `eq.${token.userId}`,
		workspace_id: `eq.${workspaceId}`,
		select: `user_id,workspace_id,role,permissions${embed?.select ?? ''}`,
		...embed?.params,
		// Two rows, not one: a second row is how a dropped user_id filter shows itself.
		limit: '2',
	});
	return singleAnchorRow(await baasRest(config, fetchImpl, `osionos_workspace_members?${query}`), token.userId, workspaceId);
}

/** The gate and the proof of the flat list: the caller's 'read' from the members row alone, refused with the embedded list's 403. */
async function requireMemberRead(token, workspaceId, config, fetchImpl) {
	workspaceAccessContext(token, workspaceId, await readMemberAnchor(token, workspaceId, null, config, fetchImpl), 'read');
}

/**
 * /api/pages/all's rows: gate, flat read, proof, strictly one after another (osionos#243 D′).
 * The gate keeps a non-member from costing a page read: without it their 403 took ~45 ms of
 * SQL against ~0.2 ms for an unknown workspace id, an oracle on the workspace's existence and
 * size. The proof runs only after the read is parsed, so a membership revoked before it answers
 * is a 403, never rows already read. Revoke-then-regrant inside the read is not seen.
 */
async function readFullPageList(token, workspaceId, select, config, fetchImpl) {
	await requireMemberRead(token, workspaceId, config, fetchImpl);
	const rows = await listFullPageRows(workspaceId, select, config, fetchImpl);
	await requireMemberRead(token, workspaceId, config, fetchImpl);
	return rows;
}

async function listWorkspacePageRefs(workspaceId, config, fetchImpl, withMeta = false) {
	// One row past the cap makes the guard above real: a workspace larger than
	// PAGE_ACCESS_MAX_PAGES answers the cap+1 and is refused, never silently truncated.
	// (A future PGRST_DB_MAX_ROWS below the cap would still truncate; live PostgREST has none.)
	const query = postgrestQuery({ workspace_id: `eq.${workspaceId}`, select: withMeta ? 'id,parent_page_id,owner_id,visibility' : 'id,parent_page_id', limit: String(PAGE_ACCESS_MAX_PAGES + 1) });
	return await baasRest(config, fetchImpl, `osionos_pages?${query}`) ?? [];
}

/**
 * Marks the listed workspaces that are staged for deletion (pendingDeleteAt / deleteAfter), which the
 * list RPC does not return. Caveat: best effort; when the read fails the list is returned unmarked,
 * so the owner sees no Cancel banner until the next list, and the delete itself is unaffected.
 */
async function withPendingDelete(workspaces, config, fetchImpl) {
	const ids = workspaces.map((entry) => String(entry.id)).filter((id) => UUID_REGEX.test(id));
	if (ids.length === 0) return workspaces;
	try {
		const rows = await baasRest(config, fetchImpl, `osionos_workspaces?id=in.(${ids.join(',')})&pending_delete_at=not.is.null&select=id,pending_delete_at,delete_after`);
		const stamps = new Map((Array.isArray(rows) ? rows : []).map((row) => [String(row.id).toLowerCase(), row]));
		return workspaces.map((entry) => {
			const stamp = stamps.get(String(entry.id).toLowerCase());
			return stamp ? { ...entry, pendingDeleteAt: stamp.pending_delete_at, deleteAfter: stamp.delete_after } : entry;
		});
	} catch (error) {
		console.warn(`[osionos-bridge] pending-delete marks unavailable: ${error?.status ?? 'error'}`);
		return workspaces;
	}
}

async function listSessionWorkspaces(authContext, config, fetchImpl) {
	if (authContext.workspaceIds.length === 0) return [];
	try {
		const rows = await baasRest(config, fetchImpl, 'rpc/osionos_bridge_list_workspaces', {
			method: 'POST',
			idempotent: true,
			body: {
				p_user_id: authContext.userId,
				p_workspace_ids: authContext.workspaceIds,
			},
		});
		const workspaces = (Array.isArray(rows) ? rows : []).map((row) => workspaceRowToEntry({
			id: row.workspace_id,
			owner_id: row.owner_id,
			name: row.workspace_name,
			slug: row.workspace_slug,
			settings: row.workspace_settings,
			created_at: row.created_at,
			updated_at: row.updated_at,
		}, {
			role: row.workspace_role,
			permissions: row.permissions,
		}));
		if (workspaces.length > 0) return await withPendingDelete(workspaces, config, fetchImpl);
		return authContext.workspaceIds.map((workspaceId) => fallbackWorkspaceEntry(workspaceId, authContext));
	} catch (error) {
		if (config.requireBaas) throw error;
		console.warn(`[osionos-bridge] workspace list fell back to session scope: ${error instanceof Error ? error.message : 'unknown error'}`);
		return authContext.workspaceIds.map((workspaceId) => fallbackWorkspaceEntry(workspaceId, authContext));
	}
}

/** Breadth-first descendants of `parentId`; a page `keep` refuses is left out with its whole subtree. */
function descendantPageIds(rows, parentId, keep = () => true) {
	const childrenByParent = new Map();
	for (const row of rows) {
		if (!row.parent_page_id) continue;
		const children = childrenByParent.get(row.parent_page_id) ?? [];
		children.push(row.id);
		childrenByParent.set(row.parent_page_id, children);
	}
	const result = [];
	const pending = [...(childrenByParent.get(parentId) ?? [])];
	const seen = new Set([parentId]);
	for (let next = 0; next < pending.length; next += 1) {
		const id = pending[next];
		if (!id || seen.has(id)) continue;
		seen.add(id);
		if (!keep(id)) continue;
		result.push(id);
		pending.push(...(childrenByParent.get(id) ?? []));
	}
	return result;
}

/**
 * The 2xx body of the bridge-identity upsert is read with the shared BaaS-body rule;
 * this call keeps its own failure shape — a non-2xx is answered above, and
 * `BaaS bridge persistence failed with …` must not change.
 */
export function isBaasPersistenceEnabled(config) {
	return config.persistence === 'baas' || (config.persistence === 'auto' && Boolean(config.serviceKey && config.baasUrl));
}

export async function persistBridgeIdentity(payload, config, fetchImpl = fetch) {
	if (!isBaasPersistenceEnabled(config)) return null;
	// User-scoped: the upsert provisions this identity's own workspace and membership, nothing
	// another user's cached allow was read under.
	const response = await bumpAccessAfter(fetchWithTimeout(fetchImpl, `${config.baasUrl}/rest/v1/rpc/osionos_bridge_upsert_workspace`, {
		method: 'POST',
		headers: {
			Accept: 'application/json',
			'Content-Type': 'application/json',
			apikey: config.serviceKey || config.publicApiKey,
			Authorization: `Bearer ${config.serviceKey}`,
		},
		body: JSON.stringify({
			p_provider: payload.provider,
			p_subject: payload.subject,
			p_email_hash: emailHash(payload.email, config),
			p_display_name: payload.name,
		}),
	}, BAAS_FETCH_TIMEOUT_MS), { userId: payload.subject });
	if (!response.ok) {
		const body = await response.text().catch(() => '');
		throw Object.assign(new Error(`BaaS bridge persistence failed with ${response.status}: ${body.slice(0, 160)}`), { status: 502 });
	}
	// No workspace row answers a session with no workspace, so a broken body must not
	// read as "this identity has no workspace".
	const body = await readBaasJson(response, { service: 'bridge identity', empty: null, fail: baasFail });
	const row = Array.isArray(body) ? body[0] : body;
	if (!row || typeof row !== 'object') return null;
	return {
		workspaceId: typeof row.workspace_id === 'string' ? row.workspace_id : undefined,
		workspaceName: typeof row.workspace_name === 'string' ? row.workspace_name : undefined,
		workspaceSlug: typeof row.workspace_slug === 'string' ? row.workspace_slug : undefined,
	};
}

export function createUserSession(payload, config, persisted = null, now = Date.now(), memberWorkspaces = [], isAdmin = false, platformRole = null, { aal, mfaReq = false } = {}) {
	const userId = payload.subject;
	// The session id is minted here, not inside the signer: it is the primary key of the
	// session row and the single-use guard of the delivered token.
	const sessionId = randomUUID();
	const fallbackWorkspaceId = uuidFromHash(`osionos-workspace:${payload.provider}:${payload.subject}`);
	const workspaceName = persisted?.workspaceName ?? `${payload.name}'s osionos`;
	const workspace = {
		_id: persisted?.workspaceId ?? fallbackWorkspaceId,
		name: workspaceName,
		slug: persisted?.workspaceSlug ?? slugify(workspaceName, `workspace-${userId.slice(0, 8)}`),
		ownerId: userId,
		memberIds: [userId],
		settings: {
			bridgeProvider: payload.provider,
			role: 'owner',
			permissions: ['create', 'read', 'update', 'delete', 'admin'],
			plan: 'Bridge',
			memberCount: 1,
		},
	};
	// Org/teamspace workspaces (osionos_workspace_members) ride along so the
	// app can hydrate + switch to them; owned ones stay private, rest shared.
	const extras = memberWorkspaces.filter((entry) => entry?._id && !sameId(entry._id, workspace._id));
	// The identity flag is the root of trust: it names the admin role, so the claim's two
	// role facts can never disagree.
	const role = claimPlatformRole(platformRole, isAdmin);
	const { token, expiresAt } = signAppSessionToken({ payload, workspace, config, now, jti: sessionId, memberWorkspaces: extras, platformRole: role, aal, mfaReq });
	return {
		expiresAt,
		sessionId,
		persona: {
			id: userId,
			email: payload.email,
			password: '',
			name: payload.name,
			emoji: '◈',
			roleBadge: 'Owner',
			persistInSessions: true,
			workspaceIds: [workspace._id, ...extras.map((entry) => entry._id)],
		},
		session: {
			userId,
			accessToken: token,
			refreshToken: '',
			privateWorkspaces: [workspace, ...extras.filter((entry) => sameId(entry.ownerId, userId))],
			sharedWorkspaces: extras.filter((entry) => !sameId(entry.ownerId, userId)),
			...(mfaReq ? { mfaRequired: true } : {}),
		},
	};
}

// One embed instead of ids-then-RPC: the FK hint is the one the page reads use (workspace_id).
const MEMBER_WORKSPACES_SELECT = 'user_id,workspace_id,role,permissions,workspace:osionos_workspaces!workspace_id(id,owner_id,name,slug,settings,created_at,updated_at)';

function updatedAtStamp(entry) {
	const stamp = Date.parse(entry.updatedAt);
	return Number.isNaN(stamp) ? Number.NEGATIVE_INFINITY : stamp;
}

/**
 * The session entries of an anchored members read, as the list RPC answered them: a workspace the
 * row cannot name is dropped, so is a non-UUID id or an excluded one, newest updated_at first.
 * Returns null when any row is not the user's: the anchor did not apply, and a row nobody can
 * vouch for would put another tenant's workspace into the token.
 */
function memberRowsToEntries(rows, userId, excludeIds) {
	if (rows.some((row) => !sameId(row?.user_id, userId))) return null;
	return rows
		.filter((row) => row.workspace && sameId(row.workspace.id, row.workspace_id))
		.filter((row) => UUID_REGEX.test(String(row.workspace_id)) && !excludeIds.includes(String(row.workspace_id)))
		.map((row) => workspaceRowToEntry(row.workspace, { role: row.role, permissions: row.permissions }))
		.sort((left, right) => Math.sign(updatedAtStamp(right) - updatedAtStamp(left)) || 0);
}

/**
 * Org/teamspace workspaces for session enrichment: a workspace appears here iff an
 * osionos_workspace_members row exists (no fallback synthesis). Best-effort: any failure
 * yields [] and the handoff proceeds, but never silently, because a WAF refusing this query
 * would otherwise mint private-only tokens with no error anywhere.
 * Caveat: sort ties keep the order PostgREST answered, where the list RPC left them unspecified.
 */
export async function memberWorkspaceEntries(userId, excludeIds, config, fetchImpl, { strict = false } = {}) {
	if (!config.serviceKey || !config.baasUrl) return [];
	try {
		const query = postgrestQuery({ user_id: `eq.${userId}`, select: MEMBER_WORKSPACES_SELECT });
		const rows = await baasRest(config, fetchImpl, `osionos_workspace_members?${query}`);
		const entries = memberRowsToEntries(Array.isArray(rows) ? rows : [], userId, excludeIds);
		if (entries) return entries;
		console.warn('[osionos-bridge] member workspaces unavailable: rows of another user');
		if (strict) throw new Error('member rows of another user');
		return [];
	} catch (error) {
		console.warn(`[osionos-bridge] member workspaces unavailable: ${error?.status ?? 'error'}`);
		if (strict) throw error;
		return [];
	}
}

function isEnvAdminEmail(payload, config) {
	return payload.emailVerified === true && isAdminAddress(config.adminEmails, payload.email);
}

/**
 * Resolve the account-level admin flag for a login. Promotes configured admin
 * emails (sticky — only ever sets true) and reads the PERSISTED flag back, so
 * admin status survives later removal of OSIONOS_ADMIN_EMAILS. Fail-safe: any
 * error degrades to the env-only answer (never throws, never blocks login).
 *
 * Promotion needs payload.emailVerified === true: an address nobody proved they
 * own must not become admin by registering it. Caveat: accounts created while
 * baas autoconfirm was on all carry email_confirmed_at, so this does not undo an
 * admin address someone already registered.
 */
async function resolveAdminFlag(payload, config, fetchImpl) {
	const isAdminEmail = isEnvAdminEmail(payload, config);
	if (!config.serviceKey || !config.baasUrl) return isAdminEmail;
	if (typeof payload.provider !== 'string' || payload.provider === '' || typeof payload.subject !== 'string' || payload.subject === '') return isAdminEmail;
	// Keyed by identity, never by address hash: an address can change hands (make-primary), a (provider, subject) cannot.
	const who = `provider=eq.${encodeURIComponent(payload.provider)}&subject=eq.${encodeURIComponent(payload.subject)}`;
	try {
		if (isAdminEmail) {
			await baasRest(config, fetchImpl, `osionos_bridge_identities?${who}&is_admin=is.false`, {
				method: 'PATCH', body: { is_admin: true }, prefer: 'return=minimal',
			});
		}
		const rows = await baasRest(config, fetchImpl, `osionos_bridge_identities?${who}&select=is_admin&limit=1`);
		const row = Array.isArray(rows) ? rows[0] : null;
		return row?.is_admin === true || isAdminEmail;
	} catch {
		return isAdminEmail;
	}
}

/**
 * The service-role call the admin-rights writers take, or null when this bridge has none.
 * `envListed`: the sign-in is admin by OSIONOS_ADMIN_EMAILS, so no re-read can make it not admin.
 */
function adminRightsDeps(config, fetchImpl, envListed = false) {
	if (!config.serviceKey || !config.baasUrl) return null;
	return { rest: (path, options) => baasRest(config, fetchImpl, path, options), envListed };
}

/**
 * With BaaS persistence on, a session must carry the workspace BaaS holds: the hash-derived
 * id of a skipped upsert names no row, so every page route would 403 for the session's 30 days.
 * One retry because a cold link is the usual cause (see BAAS_FETCH_TIMEOUT_MS); then a 503 the
 * user can act on. Persistence off (local dev) keeps the hash fallback. `requireBaas` needs no
 * branch of its own: enabled persistence never falls back.
 */
async function persistIdentityForHandoff(payload, config, fetchImpl) {
	if (!isBaasPersistenceEnabled(config)) return null;
	let lastError;
	for (let attempt = 0; attempt < 2; attempt++) {
		try {
			const persisted = await persistBridgeIdentity(payload, config, fetchImpl);
			if (persisted?.workspaceId) return persisted;
			lastError = new Error('BaaS bridge persistence returned no workspace.');
		} catch (error) {
			lastError = error;
		}
	}
	console.warn(`[osionos-bridge] BaaS persistence failed twice: ${lastError instanceof Error ? lastError.message : 'unknown error'}`);
	throw Object.assign(new Error('Sign-in could not reach the workspace service; try again.'), { status: 503 });
}

function privateWorkspaceIdOf(payload, persisted) {
	return persisted?.workspaceId ?? uuidFromHash(`osionos-workspace:${payload.provider}:${payload.subject}`);
}

/**
 * What a refresh re-reads instead of replaying: the admin flag, the platform role and the member
 * workspaces, the way a sign-in reads them. The private workspace stays the token's own.
 * A flag read as true also re-writes the admin grant it implies, so a grant lost to a failed write
 * or a revoke comes back within one refresh, not at the next sign-in (osionos#296). The flag is
 * never set here (emailVerified: false), so this cannot widen who is admin. The grant runs beside
 * the member read, not after it: both are best-effort and never reject, so on a hung link the
 * refresh waits for the slower of the two, never their sum.
 * Caveat: a read that fails degrades to fewer rights (no extras, no role), never more; the next
 * sign-in restores them. A failed flag read writes no grant.
 * Caveat: the grant is written before the rotation commits (bridge-sessions.mjs refreshSession),
 * so a refresh that then loses the parent_id race or meets a revoke has still upserted it. It is
 * idempotent and only for flagged accounts; never read the grant as proof a refresh happened.
 */
export async function readRefreshClaims(identity, { config, pg, fetchImpl }) {
	const payload = { subject: identity.sub, provider: identity.provider, email: identity.email, emailVerified: false };
	const isAdmin = await resolveAdminFlag(payload, config, fetchImpl).catch(() => false);
	const [memberWorkspaces, stillAdmin] = await Promise.all([
		memberWorkspaceEntries(identity.sub, identity.workspace_ids.slice(0, 1), config, fetchImpl),
		isAdmin ? ensureAdminRoleGrant(identity.sub, adminRightsDeps(config, fetchImpl)) : false,
	]);
	// A flag cleared between the read and the grant write (a demotion, #343) mints a non-admin token.
	const platformRole = stillAdmin ? 'admin' : (await readPlatformRole(platformRoleReader(pg), identity.sub)).role;
	return { isAdmin: stillAdmin, platformRole, memberWorkspaces };
}

/** Today's order: persist, admin flag, admin membership, member workspaces. Only env-listed sign-ins come here. */
async function readClaimsInOrder(payload, config, fetchImpl, roleReader) {
	await assertAccountNotRefused(roleReader, payload.subject);
	const persisted = await persistIdentityForHandoff(payload, config, fetchImpl);
	const flagged = await resolveAdminFlag(payload, config, fetchImpl).catch(() => false);
	const isAdmin = flagged && await ensureAdminRights(payload.subject, adminRightsDeps(config, fetchImpl, true));
	const memberWorkspaces = await memberWorkspaceEntries(payload.subject, [privateWorkspaceIdOf(payload, persisted)], config, fetchImpl);
	// The env admin is the root of trust (ADR 0005): the flag names the admin role, so the
	// catalogue is not read for an admin at all.
	const platformRole = isAdmin ? 'admin' : (await readPlatformRole(roleReader, payload.subject)).role;
	return { persisted, isAdmin, platformRole, memberWorkspaces };
}

/**
 * Persist, the admin-flag read and the member-workspace read have no input from each other, so
 * they run together. allSettled, never "start all, await one by one": a branch that rejects while
 * an earlier await is pending is an unhandled rejection, and Node 22 exits on it.
 * Persist failing is still the 503 (retried once inside persistIdentityForHandoff, no handoff);
 * a rejected read degrades as it always did (no admin, no extras).
 * A flag that comes back true re-runs today's tail: ensure unconditionally, then the member read
 * again, and the first read is discarded (the ensure upsert resets the admin row's role).
 * Caveat: the column email_hash is now written and never read; a DB admin stays admin across email
 * changes. Nothing here can widen a claim.
 */
async function readClaimsConcurrently(payload, config, fetchImpl, roleReader) {
	const [persistence, adminRead, memberRead, roleRead, refusal] = await Promise.allSettled([
		persistIdentityForHandoff(payload, config, fetchImpl),
		resolveAdminFlag(payload, config, fetchImpl),
		memberWorkspaceEntries(payload.subject, [], config, fetchImpl),
		readPlatformRole(roleReader, payload.subject),
		assertAccountNotRefused(roleReader, payload.subject),
	]);
	// Refusal first: a banned person is told so rather than that persistence failed.
	if (refusal.status === 'rejected') throw refusal.reason;
	if (persistence.status === 'rejected') throw persistence.reason;
	const persisted = persistence.value;
	const isAdmin = adminRead.status === 'fulfilled' && adminRead.value === true;
	// The role read runs with the others, so a sign-in pays one round trip and not two. An
	// admin's read is discarded: the flag is the root of trust and names the role.
	const platformRole = isAdmin ? 'admin' : (roleRead.status === 'fulfilled' ? roleRead.value.role : null);
	if (isAdmin) {
		const stillAdmin = await ensureAdminRights(payload.subject, adminRightsDeps(config, fetchImpl));
		const excludeIds = [privateWorkspaceIdOf(payload, persisted)];
		// Cleared meanwhile (#343): both first-round reads predate the demotion, so both are read again.
		const role = stillAdmin ? 'admin' : (await readPlatformRole(roleReader, payload.subject)).role;
		return { persisted, isAdmin: stillAdmin, platformRole: role, memberWorkspaces: await memberWorkspaceEntries(payload.subject, excludeIds, config, fetchImpl) };
	}
	// The private workspace is still in this read; createUserSession drops it from the extras.
	return { persisted, isAdmin, platformRole, memberWorkspaces: memberRead.status === 'fulfilled' ? memberRead.value : [] };
}

export async function createBridgeHandoff({ payload, config, kv, pg, now = Date.now(), fetchImpl = fetch }) {
	if (!config.appSessionSecret) throw Object.assign(new Error('osionos app session secret is not configured.'), { status: 503 });
	const readClaims = isEnvAdminEmail(payload, config) ? readClaimsInOrder : readClaimsConcurrently;
	// The factor lookup rides with the claim reads; a failed lookup is a 503, never an ungated token.
	const [{ persisted, isAdmin, platformRole, memberWorkspaces }, mfaReq] = await Promise.all([
		readClaims(payload, config, fetchImpl, platformRoleReader(pg)),
		mfaRequiredFor({ pg, config }, payload.subject),
	]);
	const bridgeSession = createUserSession(payload, config, persisted, now, memberWorkspaces, isAdmin, platformRole, mfaReq ? { aal: 1, mfaReq: true } : {});
	const token = randomToken();
	const expiresAt = now + config.handoffTtlMs;
	// The store keeps the record sealed and under a key derived from the token: a shared
	// Redis holds neither the token nor a usable session. The TTL outlives the handoff by a
	// minute, so an expired handoff is still found (and answered 410) instead of vanishing.
	await kv.set(handoffLookupKey(token), sealHandoffRecord({ ...bridgeSession, expiresAt }, config.appSessionSecret), config.handoffTtlMs + 60_000);
	const redirectUrl = new URL(config.callbackPath, `${config.appUrl}/`);
	redirectUrl.hash = `bridge_token=${encodeURIComponent(token)}`;
	return {
		ok: true,
		redirectUrl: redirectUrl.toString(),
		expiresIn: Math.floor(config.handoffTtlMs / 1000),
		workspaceId: bridgeSession.session.privateWorkspaces[0]?._id,
		message: 'osionos bridge handoff is ready.',
	};
}

export async function consumeHandoffToken(token, kv, now = Date.now(), secret = '') {
	const stored = await kv.getDel(handoffLookupKey(token));
	if (stored === null || stored === undefined) throw Object.assign(new Error('Bridge handoff token is invalid.'), { status: 404 });
	const record = openHandoffRecord(stored, secret);
	if (!record) throw Object.assign(new Error('Bridge handoff token is invalid.'), { status: 404 });
	if (record.expiresAt <= now) {
		throw Object.assign(new Error('Bridge handoff token has expired.'), { status: 410 });
	}
	return {
		ok: true,
		persona: record.persona,
		session: record.session,
		expiresAt: record.expiresAt,
		message: 'osionos session imported.',
	};
}

function safeUnsplashQuery(value) {
	return safeText(value, 80) || 'people workspace';
}

function safeUnsplashOrientation(value) {
	const orientation = safeText(value, 16);
	return ['landscape', 'portrait', 'squarish'].includes(orientation) ? orientation : 'landscape';
}

function safeUnsplashPerPage(value) {
	const parsed = Number(value);
	if (!Number.isFinite(parsed)) return DEFAULT_UNSPLASH_PER_PAGE;
	return Math.min(Math.max(Math.trunc(parsed), 1), MAX_UNSPLASH_PER_PAGE);
}

function safeUnsplashPage(value) {
	const parsed = Number(value);
	if (!Number.isFinite(parsed)) return 1;
	return Math.min(Math.max(Math.trunc(parsed), 1), 50);
}

async function fetchWithTimeout(fetchImpl, url, options = {}, timeoutMs = TRANSLATION_FETCH_TIMEOUT_MS) {
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), timeoutMs);
	try {
		return await fetchImpl(url, { ...options, signal: controller.signal });
	} finally {
		clearTimeout(timeout);
	}
}

export async function searchUnsplashPhotos({ query, perPage, page, orientation } = {}, config = configFromEnv(), fetchImpl = fetch) {
	if (!config.unsplashAccessKey) {
		throw Object.assign(new Error('Unsplash access key is not configured on the osionos bridge.'), { status: 503 });
	}

	const url = new URL('https://api.unsplash.com/search/photos');
	url.searchParams.set('query', safeUnsplashQuery(query));
	url.searchParams.set('per_page', String(safeUnsplashPerPage(perPage)));
	url.searchParams.set('page', String(safeUnsplashPage(page)));
	url.searchParams.set('orientation', safeUnsplashOrientation(orientation));
	url.searchParams.set('content_filter', 'high');

	const response = await fetchImpl(url.toString(), {
		method: 'GET',
		headers: {
			Accept: 'application/json',
			Authorization: `Client-ID ${config.unsplashAccessKey}`,
		},
	});

	if (!response.ok) {
		const body = await response.text().catch(() => '');
		throw Object.assign(new Error(`Unsplash search failed with ${response.status}: ${body.slice(0, 160)}`), { status: 502, upstreamStatus: response.status });
	}

	const payload = await response.json().catch(() => ({}));
	return {
		ok: true,
		results: Array.isArray(payload.results) ? payload.results : [],
		total: Number.isFinite(payload.total) ? payload.total : undefined,
	};
}

const OPENVERSE_ASPECT = { landscape: 'wide', portrait: 'tall', squarish: 'square' };

/**
 * Keyless photo search via Openverse (CC/public-domain images, no API key) —
 * results are normalized to the Unsplash payload shape so the frontend's one
 * normalizer handles both providers.
 */
export async function searchOpenversePhotos({ query, perPage, page, orientation } = {}, fetchImpl = fetch) {
	const url = new URL('https://api.openverse.org/v1/images/');
	url.searchParams.set('q', safeUnsplashQuery(query));
	url.searchParams.set('page_size', String(safeUnsplashPerPage(perPage)));
	url.searchParams.set('page', String(safeUnsplashPage(page)));
	url.searchParams.set('aspect_ratio', OPENVERSE_ASPECT[safeUnsplashOrientation(orientation)]);
	url.searchParams.set('mature', 'false');

	const response = await fetchWithTimeout(fetchImpl, url.toString(), {
		method: 'GET',
		headers: { Accept: 'application/json', 'User-Agent': 'osionos-bridge/1.0' },
	});
	if (!response.ok) {
		throw Object.assign(new Error(`Openverse search failed with ${response.status}`), { status: 502 });
	}
	const payload = await response.json().catch(() => ({}));
	const results = (Array.isArray(payload.results) ? payload.results : []).map((item) => ({
		id: `ov-${item.id}`,
		alt_description: item.title ?? null,
		urls: { regular: item.url, small: item.thumbnail ?? item.url },
		user: { name: item.creator || 'Openverse' },
		links: { html: item.foreign_landing_url },
	})).filter((item) => typeof item.urls.regular === 'string');
	return { ok: true, results, total: Number.isFinite(payload.result_count) ? payload.result_count : undefined };
}

// Cover-search cache (per process): query key → provider payload. Successes
// only, 10-minute TTL, cleared wholesale past a cap (same pattern as the
// geocode cache below) — keeps the picker snappy and provider-rate-limit safe.
const coverSearchCache = new Map();
const COVER_SEARCH_TTL_MS = 10 * 60 * 1000;

/** Unsplash refuses with 403 once the key's hourly quota is spent, 429 when throttled. */
function isUnsplashQuotaRefusal(error) {
	return error?.upstreamStatus === 403 || error?.upstreamStatus === 429;
}

/**
 * Unsplash when a key is configured, Openverse otherwise — cached. A spent
 * Unsplash quota also falls back to Openverse, so one busy hour does not turn
 * photo search off for everyone until the quota resets.
 */
export async function searchCoverPhotos(options = {}, config = configFromEnv(), fetchImpl = fetch) {
	const key = [safeUnsplashQuery(options.query), safeUnsplashPerPage(options.perPage),
		safeUnsplashPage(options.page), safeUnsplashOrientation(options.orientation)].join('|');
	const hit = coverSearchCache.get(key);
	if (hit && Date.now() - hit.at < COVER_SEARCH_TTL_MS) return hit.payload;

	let payload;
	if (config.unsplashAccessKey) {
		payload = await searchUnsplashPhotos(options, config, fetchImpl).catch((error) => {
			if (!isUnsplashQuotaRefusal(error)) throw error;
			return searchOpenversePhotos(options, fetchImpl);
		});
	} else {
		payload = await searchOpenversePhotos(options, fetchImpl);
	}
	if (coverSearchCache.size > 200) coverSearchCache.clear();
	coverSearchCache.set(key, { at: Date.now(), payload });
	return payload;
}

const UNSPLASH_DOWNLOAD_PATH = /^\/photos\/([A-Za-z0-9_-]{1,64})\/download$/;
const UNSPLASH_IXID = /^[A-Za-z0-9_-]{1,256}$/;

/**
 * The Unsplash download-tracking URL for a client-supplied `download_location`,
 * or null when it is not one. The client's string is never fetched: the URL is
 * rebuilt from constants, and only the photo id and the `ixid` attribution
 * token are carried over, each against a strict pattern.
 */
export function unsplashDownloadUrl(downloadLocation) {
	let given;
	try {
		given = new URL(safeText(downloadLocation, 1024));
	} catch {
		return null;
	}
	if (given.protocol !== 'https:' || given.hostname !== 'api.unsplash.com' || given.port !== '') return null;
	if (given.username !== '' || given.password !== '') return null;
	const photoId = UNSPLASH_DOWNLOAD_PATH.exec(given.pathname)?.[1];
	if (!photoId) return null;

	const url = new URL(`https://api.unsplash.com/photos/${photoId}/download`);
	const ixid = given.searchParams.get('ixid');
	if (ixid !== null) {
		if (!UNSPLASH_IXID.test(ixid)) return null;
		url.searchParams.set('ixid', ixid);
	}
	return url.toString();
}

/** Tells Unsplash a photo was used, which its API terms ask for on every pick. */
export async function trackUnsplashDownload(downloadLocation, config = configFromEnv(), fetchImpl = fetch) {
	if (!config.unsplashAccessKey) {
		throw Object.assign(new Error('Unsplash access key is not configured on the osionos bridge.'), { status: 503 });
	}
	const url = unsplashDownloadUrl(downloadLocation);
	if (!url) {
		throw Object.assign(new Error('downloadLocation must be an Unsplash photo download URL.'), { status: 400 });
	}
	// Never followed: the request that counts is this one, and a redirect target is not ours to choose.
	const response = await fetchWithTimeout(fetchImpl, url, {
		method: 'GET',
		redirect: 'manual',
		headers: { Accept: 'application/json', Authorization: `Client-ID ${config.unsplashAccessKey}` },
	});
	if (response.status >= 400) {
		throw Object.assign(new Error(`Unsplash download tracking failed with ${response.status}.`), { status: 502 });
	}
	return { ok: true };
}

// Burst, then steady rate, per signed-in user. A picker debounces to under 3
// requests a second and a query is at most 80 characters, so typing one never
// drains 40; a pick is a deliberate click.
const MEDIA_SEARCH_LIMIT = { capacity: 40, refillPerSec: 2 };
const MEDIA_DOWNLOAD_LIMIT = { capacity: 10, refillPerSec: 0.2 };
const MEDIA_DOWNLOAD_BODY_LIMIT_BYTES = 2048;
// Pixabay allows 100 requests a minute per key, all users together; stay under it.
const PIXABAY_UPSTREAM_LIMIT = { capacity: 90, refillPerSec: 1.5 };

/**
 * Admits a media request: a signed-in user, within their rate limit. These
 * routes spend provider keys the bridge holds, so an anonymous caller gets 401.
 * Ponytail: the bucket is shared across bridges through Redis (each process
 * keeps its own while Redis is down), and it limits one user, not the provider
 * key; a spent key shows up as the provider's own refusal (see searchCoverPhotos for what photos do then).
 */
async function admitMediaRequest(request, config, bucket, limit) {
	const { userId } = verifyAppSessionToken(bearerToken(request), config);
	await takeToken(`${bucket}:${userId}`, limit);
}

const PIXABAY_MIN_PER_PAGE = 3;

/** First rendition the hit actually has, in the given order of preference. */
function pixabayRendition(videos, order) {
	for (const size of order) {
		if (videos?.[size]?.url) return videos[size];
	}
	return null;
}

/**
 * One Pixabay hit as a cover-picker item. The cover itself is the 1280px file:
 * `large` can be 4K and tens of MB for a banner that is ~280px tall. The grid
 * uses the smallest rendition for both its still and its hover clip — a 640px
 * still is ~half the bytes of the next size (measured: 78 vs 151 KB) for a tile
 * about 126px wide.
 */
function toCoverVideo(hit) {
	const cover = pixabayRendition(hit?.videos, ['medium', 'large', 'small', 'tiny']);
	if (!cover) return null;
	const preview = pixabayRendition(hit.videos, ['tiny', 'small', 'medium', 'large']);
	return {
		id: `pixabay-${hit.id}`,
		label: safeText(hit.tags, 80) || 'Pixabay video',
		ref: cover.url,
		previewUrl: preview.thumbnail || undefined,
		previewVideoUrl: preview.url,
		credit: `Pixabay · ${safeText(hit.user, 60) || 'Pixabay'}`,
	};
}

/**
 * Pixabay video search, returned cover-ready. Pixabay takes the key in the query
 * string, so nothing derived from `url` may reach an error message or a log.
 */
export async function searchPixabayVideos({ query, perPage, page } = {}, config = configFromEnv(), fetchImpl = fetch) {
	if (!config.pixabayApiKey) {
		throw Object.assign(new Error('Pixabay API key is not configured on the osionos bridge.'), { status: 503 });
	}

	const url = new URL('https://pixabay.com/api/videos/');
	url.searchParams.set('key', config.pixabayApiKey);
	const term = safeText(query, 100);
	if (term) url.searchParams.set('q', term);
	url.searchParams.set('per_page', String(Math.max(PIXABAY_MIN_PER_PAGE, safeUnsplashPerPage(perPage))));
	url.searchParams.set('page', String(safeUnsplashPage(page)));
	url.searchParams.set('safesearch', 'true');

	const response = await fetchImpl(url.toString(), { method: 'GET', headers: { Accept: 'application/json' } });
	if (!response.ok) {
		throw Object.assign(new Error(`Pixabay video search failed with ${response.status}.`), { status: 502 });
	}

	const payload = await response.json().catch(() => ({}));
	const hits = Array.isArray(payload.hits) ? payload.hits : [];
	return {
		ok: true,
		results: hits.map(toCoverVideo).filter(Boolean),
		total: Number.isFinite(payload.totalHits) ? payload.totalHits : undefined,
	};
}

// Pixabay's API terms: "requests must be cached for 24 hours".
// Ponytail: per process, so a bridge restart empties it and re-asks Pixabay; a
// result can be up to 24 h stale. Successes only, cleared wholesale past 200
// queries (same shape as the photo cache above).
const coverVideoCache = new Map();
const COVER_VIDEO_TTL_MS = 24 * 60 * 60 * 1000;

async function searchCoverVideos(options = {}, config = configFromEnv(), fetchImpl = fetch) {
	const key = [safeText(options.query, 100), safeUnsplashPerPage(options.perPage), safeUnsplashPage(options.page)].join('|');
	const hit = coverVideoCache.get(key);
	if (hit && Date.now() - hit.at < COVER_VIDEO_TTL_MS) return hit.payload;

	// Only a cache miss reaches Pixabay, so only a miss spends the shared allowance.
	await takeToken('media-upstream:pixabay', PIXABAY_UPSTREAM_LIMIT);
	const payload = await searchPixabayVideos(options, config, fetchImpl);
	if (coverVideoCache.size > 200) coverVideoCache.clear();
	coverVideoCache.set(key, { at: Date.now(), payload });
	return payload;
}

// Geocoding cache (per process): a place NAME → resolved coordinates. Definitive
// results (a hit or a confirmed no-match) are cached; transient failures are not,
// so they retry. Keyed by the lowercased query; cleared wholesale past a cap.
const geocodeCache = new Map();

/**
 * Geocode any place in the world (city / country / region / address) to
 * coordinates via OpenStreetMap Nominatim — so the Map view can plot a name the
 * offline centroid tables don't carry. Returns `{lat, lng, label}` or `{}`.
 */
export async function geocodePlaceName(query, fetchImpl = fetch) {
	const q = safeText(query, 200).trim();
	if (!q) return {};
	const key = q.toLowerCase();
	if (geocodeCache.has(key)) return geocodeCache.get(key);
	const url = new URL('https://nominatim.openstreetmap.org/search');
	url.searchParams.set('format', 'jsonv2');
	url.searchParams.set('limit', '1');
	url.searchParams.set('q', q);
	let result = {};
	try {
		const response = await fetchWithTimeout(fetchImpl, url.toString(), {
			method: 'GET',
			headers: { Accept: 'application/json', 'User-Agent': 'osionos-geocoder/1.0 (track-binocle self-host)' },
		}, 8000);
		if (response.ok) {
			const data = await response.json().catch(() => null);
			const hit = Array.isArray(data) && data[0] ? data[0] : null;
			const lat = hit ? Number(hit.lat) : NaN;
			const lng = hit ? Number(hit.lon) : NaN;
			if (Number.isFinite(lat) && Number.isFinite(lng)) {
				result = { lat, lng, label: typeof hit.display_name === 'string' ? hit.display_name : q };
			}
		}
	} catch {
		return {}; // network/timeout — uncached so the next request retries
	}
	if (geocodeCache.size > 5000) geocodeCache.clear();
	geocodeCache.set(key, result);
	return result;
}

function safeTranslationLocale(value) {
	const locale = (safeText(value, 32) || 'fr').toLowerCase();
	if (!/^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,2}$/.test(locale)) {
		throw Object.assign(new Error('targetLocale must be a locale code.'), { status: 422 });
	}
	return locale;
}

function parseGoogleTranslateResponse(payload) {
	if (!Array.isArray(payload) || !Array.isArray(payload[0])) return null;
	const translated = payload[0]
		.map((part) => Array.isArray(part) && typeof part[0] === 'string' ? part[0] : '')
		.join('')
		.trim();
	return translated || null;
}

function parseTranslationResponse(payload) {
	if (!payload || typeof payload !== 'object') return null;
	const translated = payload.translatedText ?? payload.translation ?? payload.text;
	return typeof translated === 'string' && translated.trim() ? translated : null;
}

async function translateWithConfiguredEndpoint(text, targetLocale, config, fetchImpl) {
	if (!config.translationApiUrl) return null;
	let url;
	try {
		url = new URL(config.translationApiUrl);
	} catch {
		return null;
	}
	const response = await fetchWithTimeout(fetchImpl, url.toString(), {
		method: 'POST',
		headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
		body: JSON.stringify({ text, targetLocale, sourceLocale: 'auto' }),
	});
	if (!response.ok) return null;
	return parseTranslationResponse(await response.json().catch(() => null));
}

async function translateWithGoogle(text, targetLocale, fetchImpl) {
	const url = new URL('https://translate.googleapis.com/translate_a/single');
	url.searchParams.set('client', 'gtx');
	url.searchParams.set('sl', 'auto');
	url.searchParams.set('tl', targetLocale);
	url.searchParams.set('dt', 't');
	url.searchParams.set('q', text);
	const response = await fetchWithTimeout(fetchImpl, url.toString());
	if (!response.ok) return null;
	return parseGoogleTranslateResponse(await response.json().catch(() => null));
}

async function translateWithMyMemory(text, targetLocale, fetchImpl) {
	const url = new URL('https://api.mymemory.translated.net/get');
	url.searchParams.set('q', text);
	url.searchParams.set('langpair', `auto|${targetLocale}`);
	const response = await fetchWithTimeout(fetchImpl, url.toString());
	if (!response.ok) return null;
	const payload = await response.json().catch(() => null);
	const translated = payload?.responseData?.translatedText;
	return typeof translated === 'string' && translated.trim() ? translated : null;
}

async function translateText(text, targetLocale, config, fetchImpl, cache) {
	if (typeof text !== 'string' || !text.trim()) return text;
	const cacheKey = `${targetLocale}\u0000${text}`;
	const cached = cache.get(cacheKey);
	if (cached) return cached;
	const promise = (async () => {
		for (const translator of [
			() => translateWithConfiguredEndpoint(text, targetLocale, config, fetchImpl),
			() => translateWithGoogle(text, targetLocale, fetchImpl),
			() => translateWithMyMemory(text, targetLocale, fetchImpl),
		]) {
			try {
				const translated = await translator();
				if (translated && !translated.startsWith(`[${targetLocale}] `)) return translated;
			} catch {
				// Try the next provider.
			}
		}
		return text;
	})();
	cache.set(cacheKey, promise);
	return promise;
}

async function translateBlock(block, targetLocale, config, fetchImpl, cache) {
	if (!block || typeof block !== 'object' || Array.isArray(block)) return block;
	const next = { ...block };
	if (TRANSLATABLE_BLOCK_TYPES.has(String(block.type)) && typeof block.content === 'string') {
		next.content = await translateText(block.content, targetLocale, config, fetchImpl, cache);
	}
	if (Array.isArray(block.tableData)) {
		next.tableData = await Promise.all(block.tableData.map((row) => Array.isArray(row)
			? Promise.all(row.map((cell) => translateText(cell, targetLocale, config, fetchImpl, cache)))
			: row));
	}
	if (Array.isArray(block.children)) {
		next.children = await Promise.all(block.children.map((child) => translateBlock(child, targetLocale, config, fetchImpl, cache)));
	}
	return next;
}

async function readJson(request, maxBytes = DEFAULT_JSON_BODY_LIMIT_BYTES) {
	let body = '';
	for await (const chunk of request) {
		body += chunk;
		if (body.length > maxBytes) throw Object.assign(new Error('Request body too large.'), { status: 413 });
	}
	const parsed = body ? JSON.parse(body) : {};
	// A personal access token's write is held to its mask here, where every route reads a body.
	return request.patWriteMask ? patWritePayload(parsed, request.patWriteMask) : parsed;
}

function json(response, status, body, config, extraHeaders = {}) {
	writeJsonResponse(response, status, {
		'content-type': 'application/json; charset=utf-8',
		'cache-control': 'no-store',
		...extraHeaders,
		'access-control-allow-origin': config.allowedOrigin,
		'access-control-allow-credentials': 'true',
		vary: 'Origin',
	}, body);
}

function sse(response, event, data) {
	response.write(`event: ${event}\n`);
	response.write(`data: ${JSON.stringify(data)}\n\n`);
}

function sanitizeClaudeRequest(payload) {
	const prompt = safeText(payload.prompt, 8000);
	if (!prompt) throw Object.assign(new Error('Prompt is required.'), { status: 422 });
	const agent = safeText(payload.agent, 80);
	const model = safeText(payload.model, 40) || 'default';
	const effort = safeText(payload.effort, 20) || 'medium';
	const maxBudgetUsd = Math.min(Math.max(Number(payload.maxBudgetUsd ?? 0.5), 0.01), 2);
	const allowedToolKeys = Array.isArray(payload.allowedTools)
		? payload.allowedTools.map((tool) => safeText(tool, 40)).filter((tool) => tool in CLAUDE_TOOL_MAP)
		: ['app', 'status', 'workspace', 'list', 'search', 'read', 'create', 'update'];
	const context = payload.context && typeof payload.context === 'object' && !Array.isArray(payload.context)
		? payload.context
		: {};
	return {
		prompt,
		agent: CLAUDE_AGENT_VALUES.has(agent) ? agent : '',
		model: CLAUDE_MODEL_VALUES.has(model) ? model : 'default',
		effort: CLAUDE_EFFORT_VALUES.has(effort) ? effort : 'medium',
		maxBudgetUsd,
		allowedTools: [...new Set(allowedToolKeys.flatMap((tool) => CLAUDE_TOOL_MAP[tool]))],
		context,
	};
}

function buildClaudePrompt(request) {
	return [
		'You are Claude, speaking inside an osionos Agent page.',
		'Answer normal conversational prompts directly. Do not create or update pages unless the user asks you to work with osionos content.',
		'When the user asks to create, read, search, update, or archive osionos content, use the osionos MCP tools that are available to you.',
		'When the user asks for documentation about osionos, how the app works, or a note that demonstrates slash/block elements, call osionos_describe_app first and then create the page with explicit rich block content.',
		'Keep responses concise and suitable for a chat transcript. If you use tools, summarize what changed.',
		'Current app context:',
		JSON.stringify(request.context, null, 2).slice(0, 6000),
		'User message:',
		request.prompt,
	].join('\n\n');
}

function buildClaudeArgs(request) {
	const args = [
		'-p', buildClaudePrompt(request),
		'--output-format', 'stream-json',
		'--verbose',
		'--permission-mode', 'bypassPermissions',
		'--max-budget-usd', request.maxBudgetUsd.toFixed(2),
	];
	if (request.agent) args.push('--agent', request.agent);
	if (request.model !== 'default') args.push('--model', request.model);
	if (request.effort) args.push('--effort', request.effort);
	if (request.allowedTools.length > 0) args.push('--allowedTools', request.allowedTools.join(','));
	return args;
}

function summarizeToolResult(event) {
	const content = event?.message?.content?.[0]?.content;
	if (!Array.isArray(content)) return null;
	const toolUseId = event.message.content[0].tool_use_id;
	const text = content.map((item) => item?.text ?? '').join('\n').trim();
	return { toolUseId, text: text.slice(0, MAX_CLAUDE_TOOL_RESULT_TEXT) };
}

function emitAssistantContent(response, content) {
	if (!Array.isArray(content)) return;
	for (const item of content) {
		if (item.type === 'text' && item.text) sse(response, 'delta', { text: item.text });
		if (item.type === 'tool_use') sse(response, 'tool', { id: item.id, name: item.name, input: item.input ?? {} });
	}
}

function emitClaudeEvent(response, event) {
	if (event.type === 'assistant') {
		emitAssistantContent(response, event?.message?.content);
		return '';
	}
	if (event.type === 'user') {
		const result = summarizeToolResult(event);
		if (result) sse(response, 'tool_result', result);
		return '';
	}
	if (event.type !== 'result') return '';
	const finalResult = String(event.result ?? '');
	sse(response, 'result', { text: finalResult, sessionId: event.session_id ?? null });
	return finalResult;
}

// Caveat: this allowlist is not a security boundary. Under bypassPermissions the
// child runs as the same uid and can read /proc/<ppid>/environ, so the bridge's
// secrets stay reachable. OSIONOS_AGENT_CLAUDE must never be set on a public
// deployment; the allowlist only keeps secrets out of the child's own env dump.
export function claudeChildEnv(env) {
	return Object.fromEntries(Object.entries(env).filter(([key]) => (
		key === 'PATH' || key === 'HOME' || key === 'LANG' || key.startsWith('ANTHROPIC_')
	)));
}

// 404 hides the route entirely when the flag is off, even from admins and
// even before any session check, so a public build exposes nothing to probe.
function requireClaudeAgentAdmin(request, config) {
	if (!config.agentClaudeEnabled) throw Object.assign(new Error('Not found.'), { status: 404 });
	const session = verifyAppSessionToken(bearerToken(request), config);
	if (!session.isAdmin) throw Object.assign(new Error('Administrator access is required.'), { status: 403 });
}

async function handleClaudeAgentStream(request, response, config, spawnImpl = spawn) {
	requireClaudeAgentAdmin(request, config);
	const payload = sanitizeClaudeRequest(await readJson(request));
	response.writeHead(200, {
		'content-type': 'text/event-stream; charset=utf-8',
		'cache-control': 'no-store',
		connection: 'keep-alive',
		'access-control-allow-origin': config.allowedOrigin,
		'access-control-allow-credentials': 'true',
		vary: 'Origin',
	});
	sse(response, 'meta', {
		agent: payload.agent || 'default',
		model: payload.model,
		effort: payload.effort,
		allowedTools: payload.allowedTools,
	});

	const child = spawnImpl(process.env.CLAUDE_BIN ?? 'claude', buildClaudeArgs(payload), {
		cwd: resolve(APP_ROOT, '../../..'),
		env: claudeChildEnv(process.env),
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	let buffer = '';
	let stderr = '';
	let finalResult = '';

	function handleLine(line) {
		if (!line.trim()) return;
		let event;
		try {
			event = JSON.parse(line);
		} catch {
			sse(response, 'delta', { text: line });
			return;
		}
		finalResult = emitClaudeEvent(response, event) || finalResult;
	}

	child.stdout.on('data', (chunk) => {
		buffer += chunk.toString('utf8');
		let newline = buffer.indexOf('\n');
		while (newline >= 0) {
			handleLine(buffer.slice(0, newline));
			buffer = buffer.slice(newline + 1);
			newline = buffer.indexOf('\n');
		}
	});
	child.stderr.on('data', (chunk) => {
		stderr += chunk.toString('utf8');
	});
	request.on('close', () => {
		if (!response.writableEnded) child.kill('SIGTERM');
	});
	child.on('error', (error) => {
		sse(response, 'error', publicErrorFrame(error));
		response.end();
	});
	child.on('close', (code) => {
		if (buffer.trim()) handleLine(buffer);
		if (code !== 0) sse(response, 'error', publicErrorFrame({ message: stderr.trim() || `Claude exited with code ${code}` }));
		sse(response, 'done', { code, result: finalResult });
		response.end();
	});
}

// Only a lower-case snake_case `code` is ours: Node's own errors carry codes like ECONNRESET, which a
// client has no business parsing.
const APP_ERROR_CODE = /^[a-z][a-z0-9_]*$/;

function errorJson(response, error, config) {
	const body = { ok: false, message: error instanceof Error ? error.message : 'Bridge request failed.' };
	if (typeof error?.error === 'string' && error.error !== '') body.error = error.error;
	if (typeof error?.code === 'string' && APP_ERROR_CODE.test(error.code)) body.code = error.code;
	// The details channel: the app's ApiError reads errorBody.details
	// (packages/http-gate/src/client.ts), so a 409's server copy travels there.
	if (error?.details && typeof error.details === 'object') body.details = error.details;
	const retryAfter = Number.isFinite(error?.retryAfterSeconds) ? { 'retry-after': String(error.retryAfterSeconds) } : {};
	json(response, error.status ?? 500, body, config, retryAfter);
}

function writeOptionsResponse(response, config) {
	response.writeHead(204, {
		'access-control-allow-origin': config.allowedOrigin,
		'access-control-allow-credentials': 'true',
		'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
		'access-control-allow-headers': 'content-type, authorization, if-match, x-prismatica-bridge-timestamp, x-prismatica-bridge-signature',
		vary: 'Origin',
	});
	response.end();
}

function pageIdFromPath(pathname) {
	const match = /^\/api\/pages\/([^/]+)$/.exec(pathname);
	if (!match) return '';
	return requireUuid(decodeURIComponent(match[1]), 'pageId');
}

function pageSubresourceIdFromPath(pathname, subresource) {
	const parts = pathname.split('/');
	if (parts.length !== 5 || parts[1] !== 'api' || parts[2] !== 'pages' || parts[4] !== subresource) return '';
	return requirePageReference(decodeURIComponent(parts[3]));
}

async function handlePageList(url, request, response, config, fetchImpl) {
	const workspaceId = requireUuid(url.searchParams.get('workspaceId'), 'workspaceId');
	const token = verifyAppSessionToken(bearerToken(request), config);
	const isFullList = url.pathname === '/api/pages/all';
	const filters = isFullList ? {} : {
		databaseId: url.searchParams.has('databaseId')
			? (url.searchParams.get('databaseId') || null)
			: undefined,
		parentPageId: url.searchParams.has('parentPageId')
			? (url.searchParams.get('parentPageId') || null)
			: undefined,
		surface: PAGE_SURFACE_VALUES.has(url.searchParams.get('surface')) ? url.searchParams.get('surface') : undefined,
	};
	// Only the bulk /api/pages/all hydrate goes metadata-only (content loads lazily
	// on page open); the filtered single-list path keeps '*' so nothing regresses, read in
	// chunks so a workspace of thousands of pages is never one response.
	const select = isFullList ? PAGE_LIST_SELECT : '*';
	const rows = await readListedPages(token, workspaceId, { isFullList, filters, select }, config, fetchImpl);
	// Every row goes through the ONE decision, ancestors included (C510/C512): a page
	// under a no_access ancestor is absent here even when its own row carries no rule.
	const loader = createPageAccessLoader(token, config, fetchImpl);
	json(response, 200, pageRowsToEntries(await filterPageRowsForAccess(rows, token, loader)), config);
	return true;
}

/**
 * The page rows a list answers once the caller's 'read' on the workspace is proven. Each chunk
 * of the chunked list carries its own proof (listMemberPageRows); the full list is proven
 * before and after its one flat read (readFullPageList). Either way a membership lost
 * mid-read is a 403 and never a short list.
 */
function readListedPages(token, workspaceId, { isFullList, filters, select }, config, fetchImpl) {
	if (isFullList) return readFullPageList(token, workspaceId, select, config, fetchImpl);
	return walkPageChunks((cursor) => listMemberPageRows(token, workspaceId, { filters, select, order: 'id.asc', limit: PAGE_LIST_CHUNK, idCursor: cursor }, config, fetchImpl));
}

const PAGE_SEARCH_MAX = 25;

/** Rank a page row against a lowercased query: title-prefix > title-substring > content hit. */
function rankPageRow(row, query) {
	const title = String(row.title || 'Untitled').toLowerCase();
	const titleIndex = title.indexOf(query);
	if (titleIndex === 0) return 3;
	if (titleIndex > 0) return 2;
	try {
		if (JSON.stringify(row.content ?? '').toLowerCase().includes(query)) return 1;
	} catch { /* unserialisable content — fall back to title-only */ }
	return -1;
}

/** Legacy full-scan ranking — the fallback when the search_doc FTS column is absent. */
function legacyRankedRows(rows, query, limit) {
	return rows
		.filter((row) => !row.archived_at)
		.map((row) => ({ row, rank: rankPageRow(row, query) }))
		.filter((entry) => entry.rank >= 0)
		.sort((a, b) => b.rank - a.rank || String(b.row.updated_at || '').localeCompare(String(a.row.updated_at || '')))
		.slice(0, limit)
		.map((entry) => entry.row);
}

/** Soft title boost for ordering FTS hits (DB already returns updated_at.desc). */
export function pageTitleScore(row, query) {
	const title = String(row.title || '').toLowerCase();
	if (title.startsWith(query)) return 2;
	if (title.includes(query)) return 1;
	return 0;
}

/** Flatten a page's JSONB block tree to plain text (snippet source).
 *  The function lives in bridge-page-text.mjs now — the publish gate and the
 *  marketplace gate read a page's words, and bridge-public.mjs (which
 *  bridge-api.mjs imports) needs it too, so it cannot live here. It is
 *  RE-EXPORTED here: every existing caller keeps importing it from here. */
export { pageContentText };

/** ~80-char window around the first query token (best-effort highlight source). */
export function pageSnippet(text, query) {
	const source = String(text ?? '');
	const needle = query.split(/\s+/)[0] ?? '';
	const at = needle ? source.toLowerCase().indexOf(needle) : -1;
	if (at < 0) return source.slice(0, 80).trim();
	const start = Math.max(0, at - 30);
	return (start > 0 ? '…' : '') + source.slice(start, start + 80).trim();
}

/**
 * GET /api/pages/search?workspaceId=&q=&limit= — server-side search across ALL pages
 * in the workspace. Postgres full-text (the search_doc generated tsvector, weight A
 * title + B content) via PostgREST `wfts`, so deeply nested notes are found by
 * stemmed title OR body. Workspace-gated via requireWorkspaceAccess, then only rows
 * the caller may read (canReadPageRow); each entry carries a content `snippet`. Falls
 * back to a full-scan substring rank ONLY when an older backend lacks the search_doc
 * column — any other failure is a 5xx, never an unfiltered scan. This is the stable
 * contract the grobase vector backend (cosine /search) will later serve unchanged.
 */
async function handlePageSearch(url, request, response, config, fetchImpl) {
	const workspaceId = requireUuid(url.searchParams.get('workspaceId'), 'workspaceId');
	const authContext = await requireWorkspaceAccess(request, workspaceId, 'read', config, fetchImpl);
	const { userId } = authContext;
	const accessLoader = createPageAccessLoader(authContext, config, fetchImpl);
	const raw = (url.searchParams.get('q') || '').trim();
	const query = raw.toLowerCase();
	const limit = Math.min(Math.max(Number.parseInt(url.searchParams.get('limit') || '12', 10) || 12, 1), PAGE_SEARCH_MAX);
	if (!raw) { json(response, 200, [], config); return true; }
	// After the response and only on success: a failed search is not an action the user took.
	const emitSearch = () => config.activity?.emit({ userId }, 'search', 'search', workspaceId);
	const path = `osionos_pages?workspace_id=eq.${workspaceId}&archived_at=is.null`
		+ `&search_doc=wfts(english).${encodeURIComponent(raw)}`
		+ `&select=*&order=updated_at.desc&limit=${PAGE_SEARCH_MAX}`;
	let rows;
	try {
		rows = await baasRest(config, fetchImpl, path);
	} catch (error) {
		if (!isMissingSearchDocError(error)) throw error;
		const scanned = await filterPageRowsForAccess(await listPageRowsInChunks(workspaceId, config, fetchImpl, {}, '*'), authContext, accessLoader);
		json(response, 200, pageRowsToEntries(legacyRankedRows(scanned, query, limit)), config);
		emitSearch();
		return true;
	}
	// Ponytail: PostgREST caps the hits at PAGE_SEARCH_MAX BEFORE this filter, so when most
	// top matches are other members' private pages the result under-reports (fewer hits,
	// never another member's private one). Narrowing in SQL (`or=`) is unproven, so it is left out.
	const readable = await filterPageRowsForAccess(rows, authContext, accessLoader);
	readable.sort((a, b) => pageTitleScore(b, query) - pageTitleScore(a, query));
	const limited = readable.slice(0, limit);
	const entries = pageRowsToEntries(limited);
	entries.forEach((entry, index) => {
		const snippet = pageSnippet(pageContentText(limited[index].content), query);
		if (snippet) entry.snippet = snippet;
	});
	json(response, 200, entries, config);
	emitSearch();
	return true;
}

// Ponytail: recognises the missing column by the error TEXT (Postgres 42703 naming
// search_doc, as baasRest embeds it). A backend that words it differently gets a 5xx
// instead of the fallback scan — fails closed, never open.
function isMissingSearchDocError(error) {
	const message = error instanceof Error ? error.message : '';
	return message.includes('search_doc') && /42703|does not exist/.test(message);
}

async function handlePageRead(url, request, response, config, fetchImpl) {
	const pageId = pageIdFromPath(url.pathname);
	if (!pageId) return false;
	const { row } = await readablePageAccess(request, pageId, 'read', config, fetchImpl);
	json(response, 200, pageRowToEntry(row), config);
	return true;
}

async function handlePageConfigRead(url, request, response, config, fetchImpl) {
	const pageId = pageSubresourceIdFromPath(url.pathname, 'config');
	if (!pageId) return false;
	const { authContext } = await requirePageScopeAccess(request, pageId, {}, 'read', config, fetchImpl);
	const configRow = await fetchPageConfigRow(pageId, authContext.userId, config, fetchImpl);
	json(response, 200, {
		ok: true,
		pageId,
		config: configRow?.config && typeof configRow.config === 'object' ? configRow.config : {},
		updatedAt: configRow?.updated_at ?? null,
	}, config);
	return true;
}

// ── Marketplace (shared global app catalogue) ───────────────────────────────
// Cross-workspace reads of the system-owned marketplace use the bridge's service-role
// key (which bypasses RLS), so any authenticated user can browse published apps without
// being a member of the marketplace workspace.

/** Tally how many users have each app installed — the real "downloads" number (no mocks). */
async function marketplaceInstallCounts(config, fetchImpl) {
	const rows = await baasRest(config, fetchImpl, `osionos_page_configurations?${postgrestQuery({ page_id: `eq.${MARKETPLACE_DATABASE_ID}`, select: 'config' })}`);
	const counts = {};
	for (const r of Array.isArray(rows) ? rows : []) {
		const inst = r && r.config && r.config.installed;
		if (inst && typeof inst === 'object') for (const id of Object.keys(inst)) counts[id] = (counts[id] || 0) + 1;
	}
	return counts;
}

/** Overwrite each entry's "downloads" property with its real install count. */
function injectInstallCounts(entries, counts) {
	for (const e of entries) {
		const props = Array.isArray(e.properties) ? e.properties : (e.properties = []);
		const idProp = props.find((p) => p.key === 'identifier');
		const real = counts[idProp ? idProp.value : ''] || 0;
		const dl = props.find((p) => p.key === 'downloads');
		if (dl) dl.value = real;
		else props.push({ key: 'downloads', label: 'Installs', type: 'number', value: real });
	}
	return entries;
}

/** List published marketplace apps (records under the marketplace database, visibility public). */
async function handleMarketplaceList(request, response, config, fetchImpl) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const base = { database_id: `eq.${MARKETPLACE_DATABASE_ID}`, archived_at: 'is.null' };
	const published = await baasRest(config, fetchImpl, `osionos_pages?${postgrestQuery({ ...base, visibility: 'eq.public' })}`);
	const mine = await baasRest(config, fetchImpl, `osionos_pages?${postgrestQuery({ ...base, owner_id: `eq.${authContext.userId}` })}`);
	const byId = new Map();
	for (const r of [...(Array.isArray(published) ? published : []), ...(Array.isArray(mine) ? mine : [])]) {
		if (r && r.id) byId.set(r.id, r);
	}
	const rows = [...byId.values()].sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
	const counts = await marketplaceInstallCounts(config, fetchImpl);
	json(response, 200, injectInstallCounts(pageRowsToEntries(rows), counts), config);
	return true;
}

/** Marketplace rows are read without workspace membership: in the catalogue AND public, owned or collaborated. */
function isReadableMarketplaceRow(row, userId) {
	return row?.workspace_id === MARKETPLACE_WORKSPACE_ID && canReadAsNonMember(row, userId);
}

/** One marketplace app record + its child sub-pages (Details/Features/Changelog/…), with content. */
async function handleMarketplaceApp(appId, request, response, config, fetchImpl) {
	const { userId } = verifyAppSessionToken(bearerToken(request), config);
	const id = requireUuid(appId, 'appId');
	const appRow = await fetchPageRow(id, config, fetchImpl);
	if (!isReadableMarketplaceRow(appRow, userId)) {
		throw Object.assign(new Error('App not found.'), { status: 404 });
	}
	const childRows = await baasRest(config, fetchImpl, `osionos_pages?${postgrestQuery({
		parent_page_id: `eq.${id}`,
		archived_at: 'is.null',
		order: 'created_at.asc',
	})}`);
	const counts = await marketplaceInstallCounts(config, fetchImpl);
	json(response, 200, {
		app: injectInstallCounts([pageRowToEntry(appRow)], counts)[0],
		children: pageRowsToEntries((Array.isArray(childRows) ? childRows : []).filter((row) => isReadableMarketplaceRow(row, userId))),
	}, config);
	return true;
}

/** Per-user installed-app set (stored in osionos_page_configurations keyed to the marketplace db). */
async function handleMarketplaceInstalledRead(request, response, config, fetchImpl) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const row = await fetchPageConfigRow(MARKETPLACE_DATABASE_ID, authContext.userId, config, fetchImpl);
	const cfg = row?.config && typeof row.config === 'object' ? row.config : {};
	json(response, 200, { installed: cfg.installed && typeof cfg.installed === 'object' ? cfg.installed : {} }, config);
	return true;
}

/** Replace the caller's installed-app set. */
async function handleMarketplaceInstalledWrite(request, response, config, fetchImpl) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const installed = safeJsonObject(payload.installed, 'installed');
	await baasRest(config, fetchImpl, 'osionos_page_configurations?on_conflict=user_id,page_id', {
		method: 'POST',
		body: {
			page_id: MARKETPLACE_DATABASE_ID,
			workspace_id: MARKETPLACE_WORKSPACE_ID,
			user_id: authContext.userId,
			config: { installed },
			updated_at: new Date().toISOString(),
		},
		prefer: 'resolution=merge-duplicates,return=minimal',
	});
	json(response, 200, { ok: true, installed }, config);
	return true;
}

/**
 * Publish an app record the caller owns into the marketplace (public + published-locked).
 * An app the caller cannot read answers like a missing one; a readable one they do not own is a 403.
 */
async function handleMarketplacePublish(request, response, config, fetchImpl, env = process.env) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const pageId = requireUuid(payload.pageId, 'pageId');
	const row = await fetchPageRow(pageId, config, fetchImpl);
	if (!isReadableMarketplaceRow(row, authContext.userId)) throw Object.assign(new Error('Page not found.'), { status: 404 });
	if (!canChangePageSharing(row, authContext.userId)) {
		throw Object.assign(new Error('Only the owner can publish this app.'), { status: 403 });
	}
	// RL22 (ADR 0087): a custom app has no review queue, so it is never published.
	if (isCustomAppProperties(row.properties)) throw Object.assign(new Error('Custom apps cannot be published.'), { status: 403 });
	// L0 asks BEFORE the app goes public: its title and its text are the words
	// that are checked, and a warning is the author's question (409) — the app
	// stays private until they answer it.
	const decision = askBeforeWrite({ text: pagePublishText(row), surface: 'marketplace', env, payload });
	if (decision.outcome === 'needs_ack') {
		json(response, 409, moderationWarningBody(decision), config);
		return true;
	}
	const props = (Array.isArray(row.properties) ? row.properties : []).filter((p) => p && p.key !== 'published' && p.key !== 'publishedAt');
	props.push({ key: 'published', label: 'Published', type: 'checkbox', value: true });
	props.push({ key: 'publishedAt', label: 'Published at', type: 'date', value: new Date().toISOString() });
	const updated = await bumpAccessAfter(baasRest(config, fetchImpl, `osionos_pages?id=eq.${pageId}`, {
		method: 'PATCH',
		body: { properties: props, visibility: 'public', updated_at: new Date().toISOString() },
		prefer: 'return=representation',
	}), { workspaceId: MARKETPLACE_WORKSPACE_ID });
	await publishAppChildren(pageId, authContext.userId, config, fetchImpl);
	json(response, 200, pageRowToEntry(Array.isArray(updated) ? updated[0] : updated), config);
	return true;
}

/**
 * An app's own pages (Details, Features, …) are created private, so publishing the app
 * also makes public its DIRECT children that the publisher owns in the marketplace
 * workspace. A child owned by anyone else is never touched.
 */
async function publishAppChildren(appId, userId, config, fetchImpl) {
	const children = await baasRest(config, fetchImpl, `osionos_pages?${postgrestQuery({ parent_page_id: `eq.${appId}`, select: 'id,owner_id,workspace_id' })}`);
	const ids = (Array.isArray(children) ? children : [])
		.filter((child) => child.workspace_id === MARKETPLACE_WORKSPACE_ID && canChangePageSharing(child, userId))
		.map((child) => child.id);
	if (ids.length === 0) return;
	await bumpAccessAfter(baasRest(config, fetchImpl, `osionos_pages?${inFilter('id', ids)}`, {
		method: 'PATCH',
		body: { visibility: 'public', updated_at: new Date().toISOString() },
		prefer: 'return=minimal',
	}), { workspaceId: MARKETPLACE_WORKSPACE_ID });
}

/** Default property set for a freshly created draft app. */
function defaultAppProperties(identifier) {
	return [
		{ key: 'company', label: 'Company', type: 'text', value: '' },
		{ key: 'verified', label: 'Verified', type: 'checkbox', value: false },
		{ key: 'website', label: 'Website', type: 'url', value: '' },
		{ key: 'shortDescription', label: 'Description', type: 'text', value: '' },
		{ key: 'version', label: 'Version', type: 'text', value: '0.1.0' },
		{ key: 'identifier', label: 'Identifier', type: 'text', value: identifier },
		{ key: 'categories', label: 'Categories', type: 'multi_select', value: [] },
		{ key: 'resources', label: 'Resources', type: 'multi_select', value: [] },
		{ key: 'published', label: 'Published', type: 'checkbox', value: false },
		{ key: 'launchKind', label: 'Launch', type: 'text', value: 'embed' },
		{ key: 'launchUrl', label: 'Launch URL', type: 'url', value: '' },
	];
}

const MARKETPLACE_SUBPAGES = [
	['Details', 'icon:file-text'], ['Features', 'icon:sparkles'], ['Changelog', 'icon:history'],
	['Installation', 'icon:download'], ['Categories', 'icon:tag'], ['Resources', 'icon:link'],
];

/** Create a new DRAFT app (owned by the caller, not yet public) + its standard child sub-pages. */
async function handleMarketplaceCreate(request, response, config, fetchImpl) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const title = safeText(payload.title, 200) || 'New app';
	const appId = randomUUID();
	const identifier = `app.${appId.slice(0, 8)}`;
	let properties = defaultAppProperties(identifier);
	if (payload.custom === true) {
		// A custom Link app (ADR 0087 U1): its address is validated here, not only in the sheet (P3).
		const custom = customAppProperties(payload.launchUrl);
		if (!custom.ok) throw Object.assign(new Error(custom.message), { status: 400 });
		const keys = new Set(custom.properties.map((p) => p.key));
		properties = [...properties.filter((p) => !keys.has(p.key)), ...custom.properties];
	}
	await bumpAccessAfter(baasRest(config, fetchImpl, 'osionos_pages', {
		method: 'POST',
		body: {
			id: appId, workspace_id: MARKETPLACE_WORKSPACE_ID, parent_page_id: MARKETPLACE_DATABASE_ID,
			owner_id: authContext.userId, database_id: MARKETPLACE_DATABASE_ID, title, icon: 'icon:box',
			surface: 'app', visibility: 'private', collaborators: [], properties, content: [],
		},
		prefer: 'return=minimal',
	}), { workspaceId: MARKETPLACE_WORKSPACE_ID });
	for (const [t, ic] of MARKETPLACE_SUBPAGES) {
		await bumpAccessAfter(baasRest(config, fetchImpl, 'osionos_pages', {
			method: 'POST',
			body: {
				id: randomUUID(), workspace_id: MARKETPLACE_WORKSPACE_ID, parent_page_id: appId, owner_id: authContext.userId,
				title: t, icon: ic, surface: 'page', visibility: 'private', collaborators: [], properties: [], content: [],
			},
			prefer: 'return=minimal',
		}), { workspaceId: MARKETPLACE_WORKSPACE_ID });
	}
	json(response, 201, pageRowToEntry(await fetchPageRow(appId, config, fetchImpl)), config);
	return true;
}

/**
 * Owner-only edit of a draft app's title / icon / properties. An app the caller cannot
 * read answers like a missing one; a readable one they do not own is a 403.
 */
async function handleMarketplaceUpdate(appId, request, response, config, fetchImpl, approvals) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const id = requireUuid(appId, 'appId');
	const row = await fetchPageRow(id, config, fetchImpl);
	if (!isReadableMarketplaceRow(row, authContext.userId)) throw Object.assign(new Error('App not found.'), { status: 404 });
	if (!sameId(row.owner_id, authContext.userId)) throw Object.assign(new Error('Only the owner can edit this app.'), { status: 403 });
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const patch = { updated_at: new Date().toISOString() };
	if (hasOwn(payload, 'title')) patch.title = safeText(payload.title, 200) || 'New app';
	if (hasOwn(payload, 'icon')) patch.icon = safeText(payload.icon, 80) || null;
	if (hasOwn(payload, 'properties')) patch.properties = safeJsonArray(payload.properties);
	const body = await appRowPatch(row, patch, { ...approvals, config, request, session: authContext });
	// A custom app whose address changes is made private again (RL23): that write narrows access.
	const workspaceScope = touchesPageAccess(body) ? { workspaceId: MARKETPLACE_WORKSPACE_ID } : null;
	const updated = await bumpAccessAfter(baasRest(config, fetchImpl, `osionos_pages?id=eq.${id}`, { method: 'PATCH', body, prefer: 'return=representation' }), workspaceScope);
	json(response, 200, pageRowToEntry(Array.isArray(updated) ? updated[0] : updated), config);
	return true;
}

/** customAppWrite (ADR 0087 RL22/RL23) as a thrown status, for the two paths that write an app row. */
function customAppPatch(storedRow, patch, config) {
	const result = customAppWrite(storedRow, patch, { ownHosts: config.ownHosts });
	if (!result.ok) throw Object.assign(new Error(result.message), { status: result.status });
	return result.patch;
}

/**
 * The generic page update reaches marketplace rows too: when it carries a field the custom
 * app policy rules on, the full row is read (the write context holds auth columns only).
 */
async function marketplacePagePayload(existing, payload, config, fetchImpl, change) {
	if (!sameId(existing.workspace_id, MARKETPLACE_WORKSPACE_ID)) return payload;
	if (!['visibility', 'properties', 'collaborators'].some((key) => hasOwn(payload, key))) return payload;
	return appRowPatch(await fetchPageRow(existing.id, config, fetchImpl), payload, { ...change, config });
}

/**
 * What the two app write paths write: the custom app policy, then the workspace approvals an
 * address change voids (apps-os AO52), reset and audited before the row itself is written.
 */
async function appRowPatch(storedRow, patch, { pg, env, config, request, session }) {
	const body = customAppPatch(storedRow, patch, config);
	await resetApprovalsOnAddressChange({ pg, config, env }, { session, request, app: storedRow, nextProperties: body.properties });
	return body;
}

async function handleMarketplacePatch(url, request, response, config, fetchImpl, approvals) {
	const m = /^\/api\/marketplace\/apps\/([^/]+)$/.exec(url.pathname);
	if (!m) return false;
	return handleMarketplaceUpdate(decodeURIComponent(m[1]), request, response, config, fetchImpl, approvals);
}

/**
 * The creator's custom app plus its sub-pages, read breadth-first inside the marketplace
 * workspace. The generic page delete cannot reach these rows: its cascade needs workspace
 * membership, which nobody holds in the marketplace.
 */
async function marketplaceSubtreeIds(appId, userId, config, fetchImpl) {
	const seen = new Set([appId]);
	const descendants = [];
	for (let frontier = [appId]; frontier.length > 0;) {
		const next = [];
		for (const chunk of idChunks(frontier)) {
			const rows = await baasRest(config, fetchImpl, `osionos_pages?${inFilter('parent_page_id', chunk)}&workspace_id=eq.${MARKETPLACE_WORKSPACE_ID}&select=id,owner_id`);
			for (const row of Array.isArray(rows) ? rows : []) {
				if (seen.has(row.id)) continue;
				// A sub-page someone else owns would be orphaned or deleted on their behalf.
				if (!sameId(row.owner_id, userId)) throw Object.assign(new Error('This app holds a page you do not own.'), { status: 409 });
				seen.add(row.id);
				descendants.push(row.id);
				next.push(row.id);
			}
		}
		frontier = next;
	}
	return descendants;
}

/**
 * DELETE /api/marketplace/apps/:id — the creator removes their own custom (Link) app and its
 * sub-pages, shared or not. Anyone else gets the 404 a missing app gets, so the route never
 * confirms an app exists; a built-in app is a 403 and is never deleted. Hard delete, deepest
 * first, every write scoped to the marketplace workspace and the creator (handlePageDelete).
 */
async function handleMarketplaceDelete(url, request, response, config, fetchImpl) {
	const m = /^\/api\/marketplace\/apps\/([^/]+)$/.exec(url.pathname);
	if (!m) return false;
	const { userId } = verifyAppSessionToken(bearerToken(request), config);
	const id = requireUuid(decodeURIComponent(m[1]), 'appId');
	const row = await fetchPageRow(id, config, fetchImpl);
	if (!sameId(row?.workspace_id, MARKETPLACE_WORKSPACE_ID) || !sameId(row.owner_id, userId)) throw Object.assign(new Error('App not found.'), { status: 404 });
	if (!isCustomAppProperties(row.properties)) throw Object.assign(new Error('Only custom apps can be removed.'), { status: 403 });
	const descendantIds = await marketplaceSubtreeIds(id, userId, config, fetchImpl);
	const scope = `&workspace_id=eq.${MARKETPLACE_WORKSPACE_ID}&owner_id=eq.${userId}`;
	for (const chunk of idChunks([...[...descendantIds].reverse(), id])) {
		await bumpAccessAfter(baasRest(config, fetchImpl, `osionos_pages?${inFilter('id', chunk)}${scope}`, {
			method: 'DELETE',
			prefer: 'return=minimal',
		}), { workspaceId: MARKETPLACE_WORKSPACE_ID });
	}
	json(response, 200, { ok: true, deletedIds: [id, ...descendantIds] }, config);
	return true;
}

/** Read the shared (per-database) header template a designer saved (stored under the system user). */
async function handleMarketplaceTemplateRead(url, request, response, config, fetchImpl) {
	const databaseId = requireUuid(url.searchParams.get('databaseId'), 'databaseId');
	// G6 F1: the template is shared per database, so only who may read that page (the GET
	// /api/pages/:id gate, workspace membership included) sees it — `shared` alone is not enough.
	// The gate's not-found (a missing page, or one hidden from the caller: C134 keeps them alike)
	// is no template rather than a 404: production's marketplace database has no page row, and
	// every app page logged that 404 as a console error (2026-11-04). No config row is read then.
	try {
		await readablePageAccess(request, databaseId, 'read', config, fetchImpl);
	} catch (error) {
		if (error?.status !== 404) throw error;
		json(response, 200, { template: null }, config);
		return true;
	}
	const row = await fetchPageConfigRow(databaseId, MARKETPLACE_SYSTEM_USER, config, fetchImpl);
	const cfg = row?.config && typeof row.config === 'object' ? row.config : {};
	json(response, 200, { template: cfg.headerTemplate ?? null }, config);
	return true;
}

/** Save a shared (per-database) header template — whoever may update the database page. */
async function handleMarketplaceTemplateWrite(request, response, config, fetchImpl) {
	verifyAppSessionToken(bearerToken(request), config);
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const databaseId = requireUuid(payload.databaseId, 'databaseId');
	const template = safeJsonObject(payload.template, 'template');
	// G6 F1: requirePageScopeAccess answers an unreadable page with a fallback scope and
	// no row; a write keyed on a page id must have the row, so that case is a 404.
	const { row: dbRow } = await requirePageScopeAccess(request, databaseId, payload, 'update', config, fetchImpl);
	if (!dbRow) throw Object.assign(new Error('Page not found.'), { status: 404 });
	await baasRest(config, fetchImpl, 'osionos_page_configurations?on_conflict=user_id,page_id', {
		method: 'POST',
		body: {
			page_id: databaseId,
			workspace_id: dbRow.workspace_id,
			user_id: MARKETPLACE_SYSTEM_USER,
			config: { headerTemplate: template },
			updated_at: new Date().toISOString(),
		},
		prefer: 'resolution=merge-duplicates,return=minimal',
	});
	json(response, 200, { ok: true }, config);
	return true;
}

async function handleMarketplaceGet(url, request, response, config, fetchImpl) {
	if (url.pathname === '/api/marketplace/apps') return handleMarketplaceList(request, response, config, fetchImpl);
	if (url.pathname === '/api/marketplace/installed') return handleMarketplaceInstalledRead(request, response, config, fetchImpl);
	if (url.pathname === '/api/marketplace/header-template') return handleMarketplaceTemplateRead(url, request, response, config, fetchImpl);
	const m = /^\/api\/marketplace\/apps\/([^/]+)$/.exec(url.pathname);
	if (m) return handleMarketplaceApp(decodeURIComponent(m[1]), request, response, config, fetchImpl);
	return false;
}

async function handleMarketplacePost(url, request, response, config, fetchImpl, env = process.env) {
	if (url.pathname === '/api/marketplace/apps') return handleMarketplaceCreate(request, response, config, fetchImpl);
	if (url.pathname === '/api/marketplace/installed') return handleMarketplaceInstalledWrite(request, response, config, fetchImpl);
	if (url.pathname === '/api/marketplace/publish') return handleMarketplacePublish(request, response, config, fetchImpl, env);
	if (url.pathname === '/api/marketplace/header-template') return handleMarketplaceTemplateWrite(request, response, config, fetchImpl);
	return false;
}

/**
 * Owner-scoped page graph from the CANONICAL osionos_pages (replaces the duplicate
 * Mongo og_notes as the graph's note source). Returns the viewer's own pages as a
 * BaaS graph (note nodes + parent + tag edges). Owner-scoping is authoritative here:
 * we only include rows the caller owns, so the graph never leaks another user's pages.
 */
/** osionos_workspace_databases rows for the given workspace ids — THROWS on a
 *  backend failure. ACL callers use this so a transient blip (postgres still
 *  starting, Kong 502) surfaces as a retryable 5xx, NOT a swallowed [] that the
 *  ACL then reports as a permanent 403 "no accessible mount" — which the live-DB
 *  client latches for the whole SPA lifetime (see livePoll.isPermanentDenial). */
async function fetchWorkspaceDatabases(workspaceIds, config, fetchImpl) {
	if (workspaceIds.length === 0) return [];
	const rows = await readInChunks(workspaceIds, async (chunk) => {
		const part = await baasRest(config, fetchImpl, `osionos_workspace_databases?${inFilter('workspace_id', chunk)}&select=workspace_id,db_id,engine,tables,edges_table,label`);
		return Array.isArray(part) ? part : [];
	});
	return rows;
}

/** Graceful variant — [] on any failure. For the data graph, which degrades to
 *  no records rather than erroring. NOT for ACL checks (see fetchWorkspaceDatabases). */
async function listWorkspaceDatabases(workspaceIds, config, fetchImpl) {
	try {
		return await fetchWorkspaceDatabases(workspaceIds, config, fetchImpl);
	} catch {
		return [];
	}
}

/** Page graph across `workspaceIds` — the caller's own workspaces — of the pages the caller may read. */
async function readablePageGraph(workspaceIds, authContext, config, fetchImpl) {
	const { userId } = authContext;
	const loader = createPageAccessLoader(authContext, config, fetchImpl);
	const rows = [];
	for (const workspaceId of workspaceIds) {
		// Metadata only, and no archived rows: pagesToGraph reads nothing outside
		// PAGE_LIST_SELECT and drops archived rows itself, so the graph is unchanged while
		// the page content JSONB and the archived rows never cross the wire.
		const wsRows = await listPageRows(workspaceId, config, fetchImpl, { archivedAt: null }, PAGE_LIST_SELECT);
		// Inheritance applies here too: a no_access ancestor hides its whole subtree from
		// the graph, whatever the page's own row says (C510/C512).
		rows.push(...await filterPageRowsForAccess(wsRows, authContext, loader));
	}
	// The inline [[page:]] edges, read live through the ONE edge-read module
	// (C99): both endpoints are checked against their live page row, and an
	// endpoint that is not a node of this graph takes the edge with it.
	const { links } = await readLinkEdges(
		(rpc, body) => baasRest(config, fetchImpl, `rpc/${rpc}`, { method: 'POST', body }),
		{
			sourceIds: rows.map((row) => String(row.id)),
			userId,
			workspaces: workspaceIds,
			allowed: new Set(rows.map((row) => String(row.id))),
		},
	).catch(() => ({ links: [] }));
	return pagesToGraph(rows, links);
}

/**
 * Record graph from the workspaces' authorized mounts (empty when none / on error).
 * The record graph READS the mounted databases, so it takes the same gate as the
 * database routes: a mount whose membership may not read contributes no record node.
 * A membership that cannot be read is a miss, so the graph degrades to fewer nodes
 * rather than to a failure.
 */
async function workspaceRecordGraph(authContext, workspaceIds, config, fetchImpl) {
	const wsdb = await listWorkspaceDatabases(workspaceIds, config, fetchImpl);
	const members = await workspaceMembers(authContext, [...new Set(wsdb.map((row) => row && row.workspace_id).filter(Boolean))], config, fetchImpl).catch(() => new Map());
	const request = overviewRequest(wsdb.filter((row) => row && canReadDatabase(members.get(row.workspace_id) ?? null)));
	if (!request) return { nodes: [], edges: [] };
	try {
		return (await baasQueryPost(config, fetchImpl, '/graph/overview', request, GRAPH_FETCH_TIMEOUT_MS)) ?? { nodes: [], edges: [] };
	} catch {
		return { nodes: [], edges: [] };
	}
}

/**
 * GET /api/graph/data — the whole multi-engine ecosystem the viewer can access:
 * note nodes ⊕ records from every database their workspaces are linked to (via
 * osionos_workspace_databases). scope=workspace (default — the requested or token
 * workspace) | account (every workspace the session is a member of). A workspace
 * the session can't access contributes nothing.
 */
async function handleGraphData(url, request, response, config, fetchImpl) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const scope = url.searchParams.get('scope') === 'account' ? 'account' : 'workspace';
	const requested = url.searchParams.get('workspaceId');
	// The workspaces the caller may read, LIVE (C98): the private workspace of the
	// token and the members table read now — never the token's member list.
	const accessible = await callerWorkspaces(authContext, config, fetchImpl);
	const workspaceIds = scope === 'account'
		? accessible
		: requested
			? (accessible.includes(requested) ? [requested] : [])
			: accessible;
	const noteGraph = await readablePageGraph(workspaceIds, authContext, config, fetchImpl);
	const recordGraph = await workspaceRecordGraph(authContext, workspaceIds, config, fetchImpl);
	json(response, 200, mergeGraphs(noteGraph, recordGraph), config);
	return true;
}

// ── Record → note (workstream D) ────────────────────────────────────────────
// A record in any engine the viewer's workspaces are linked to (via
// osionos_workspace_databases) can be read or opened as a deterministic note.
// Access is the token's workspaceIds ∪ the live member workspaces, then the
// dbId must appear in one of those workspaces' mounts. handleGraphData no
// longer uses this union: it reads the live members only (callerWorkspaces).
// Caveat: the token's list outlives a removal by up to its TTL (an hour), so a
// removed member keeps these mounts until the session cut-off the membership
// trigger writes (auth_session_cutoffs, polled every 10 s) ends the session.

/**
 * The caller's membership in a mount's workspace. `callerWorkspaceMember` reads it
 * LIVE (the members row), because the token's role map is frozen at mint time and a
 * demotion must not survive it.
 * A miss on the caller's OWN private workspace is not a miss: that workspace was
 * created for them and they own it, so a members row that cannot be read there must
 * not lock them out of their own databases. Every other miss is a miss (deny).
 * Caveat: a team workspace the token merely LISTS but whose members row is gone reads
 * as no membership — the caller is refused the database, which is the safe direction.
 */
async function mountWorkspaceMember(authContext, workspaceId, config, fetchImpl) {
	const member = await callerWorkspaceMember(authContext, workspaceId, config, fetchImpl);
	if (member) return member;
	if (!sameId(authContext.workspaceIds[0], workspaceId)) return null;
	return { role: 'owner', permissions: ['create', 'read', 'update', 'delete', 'admin'] };
}

/** The caller's membership in each of the given workspaces — one read per workspace. */
async function workspaceMembers(authContext, workspaceIds, config, fetchImpl) {
	const members = new Map();
	for (const workspaceId of workspaceIds) {
		if (members.has(workspaceId)) continue;
		members.set(workspaceId, await mountWorkspaceMember(authContext, workspaceId, config, fetchImpl));
	}
	return members;
}

/**
 * Resolve `{dbId}` to the wsdb mount the session may read, or 403. Returns the
 * matching osionos_workspace_databases row (engine + linking workspace_id) and the
 * caller's membership in that workspace — the role the database gates read.
 */
async function resolveAccessibleMount(request, dbId, config, fetchImpl) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const memberIds = await memberWorkspaceIds(authContext.userId, config, fetchImpl, { required: true });
	const accessible = [...new Set([...authContext.workspaceIds, ...memberIds])];
	const mounts = await fetchWorkspaceDatabases(accessible, config, fetchImpl);
	const candidates = mounts.filter((row) => row && row.db_id === dbId);
	if (candidates.length === 0) throw Object.assign(new Error('Database is not linked to an accessible workspace.'), { status: 403 });
	// A database mounted in two of the caller's OWN workspaces takes the most permissive
	// of their roles there: both mounts are the caller's, so this grants nothing they did
	// not already have — it only keeps the gate from answering on the weaker membership.
	const members = await workspaceMembers(authContext, candidates.map((row) => row.workspace_id), config, fetchImpl);
	let best = null;
	for (const mount of candidates) {
		const member = members.get(mount.workspace_id) ?? null;
		if (!best || memberDatabaseStrength(member) > memberDatabaseStrength(best.member)) best = { mount, member };
	}
	return { authContext, mount: best.mount, member: best.member };
}

/**
 * The realtime-token grant's mount check — the SAME rule as resolveAccessibleMount:
 * the session's own workspaces ∪ the workspaces the user is a member of, then the
 * dbId must appear in a mount whose membership may read the database. Kept here
 * because the token module must not import bridge-api.mjs: it would be a cycle.
 */
async function hasAccessibleMount(session, dbId, config, fetchImpl) {
	const memberIds = await memberWorkspaceIds(session.userId, config, fetchImpl, { required: true });
	const accessible = [...new Set([...session.workspaceIds, ...memberIds])];
	const mounts = await fetchWorkspaceDatabases(accessible, config, fetchImpl);
	const candidates = mounts.filter((row) => row && row.db_id === dbId);
	const members = await workspaceMembers(session, candidates.map((row) => row.workspace_id), config, fetchImpl);
	return candidates.some((row) => canReadDatabase(members.get(row.workspace_id) ?? null));
}

/**
 * Set of db_ids the caller may READ — every mount linked to a workspace the user owns
 * or is a member of (the user→workspace→database M2M relation), narrowed to the mounts
 * whose membership may read a database. Verifies the app session (401 on a
 * missing/invalid token). Used to membership-scope the Databases navigator listing the
 * same way `resolveAccessibleMount` scopes reads.
 */
async function accessibleMountIds(request, config, fetchImpl) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const memberIds = await memberWorkspaceIds(authContext.userId, config, fetchImpl, { required: true });
	const accessible = [...new Set([...authContext.workspaceIds, ...memberIds])];
	const mounts = await fetchWorkspaceDatabases(accessible, config, fetchImpl);
	const members = await workspaceMembers(authContext, [...new Set(mounts.map((row) => row && row.workspace_id).filter(Boolean))], config, fetchImpl);
	const readable = new Set();
	for (const mount of mounts) {
		if (!mount || !mount.db_id) continue;
		if (canReadDatabase(members.get(mount.workspace_id) ?? null)) readable.add(mount.db_id);
	}
	return readable;
}

// Hyphens and dots stay (Mongo-style names: og-notes, a.b); `.`, `..` and a leading dot do not.
// The pattern itself lives in bridge-social-core.mjs (QUERY_ROUTER_TABLE): the query-router
// path builder and the realtime token grant must accept the same table names.

/**
 * G6 F3: `table` comes from the URL but the mount ACL only vouches for `dbId`, so a segment
 * that decodes to path separators or `..` could address another upstream path. Only
 * identifier-shaped names pass (422 otherwise), and the name is encoded anyway.
 */
export function queryRouterTablePath(dbId, table) {
	if (!QUERY_ROUTER_TABLE.test(table)) throw Object.assign(new Error('table is not a valid table name.'), { status: 422 });
	return `/${dbId}/tables/${encodeURIComponent(table)}`;
}

/** Fetch one record via the query-router (engine-aware pk column). */
async function fetchRecordRow(dbId, table, pk, engine, config, fetchImpl) {
	const pkColumn = pkColumnForEngine(engine);
	// An all-digit pk binds to an integer key column (pg/mysql serial ids); a
	// non-numeric pk (e.g. mongo `evt-000001`) stays a string. Sending "1234" as a
	// string to an int column makes the data-plane 409 on the type mismatch.
	const pkValue = /^\d+$/.test(pk) ? Number(pk) : pk;
	const result = await baasQueryPost(config, fetchImpl, queryRouterTablePath(dbId, table), {
		op: 'get',
		filter: { [pkColumn]: pkValue },
	});
	if (Array.isArray(result)) return result[0] ?? null;
	if (result && typeof result === 'object' && Array.isArray(result.rows)) return result.rows[0] ?? null;
	if (result && typeof result === 'object' && result.row) return result.row;
	return result ?? null;
}

/** GET /api/records/:dbId/:table/:pk — read one record + its deterministic note id. */
async function handleRecordRead(match, request, response, config, fetchImpl) {
	const dbId = requireUuid(decodeURIComponent(match[1]), 'dbId');
	const table = safeText(decodeURIComponent(match[2]), 120);
	const pk = safeText(decodeURIComponent(match[3]), 220);
	if (!table || !pk) throw Object.assign(new Error('table and pk are required.'), { status: 422 });
	const { mount, member } = await resolveAccessibleMount(request, dbId, config, fetchImpl);
	if (!canReadDatabase(member)) throw databasePermissionError('read');
	const row = await fetchRecordRow(dbId, table, pk, mount.engine, config, fetchImpl);
	if (!row) throw Object.assign(new Error('Record not found.'), { status: 404 });
	json(response, 200, { dbId, table, pk, row, noteId: recordNoteId(dbId, table, pk) }, config);
	return true;
}

/**
 * Resolve-or-create the deterministic note that mirrors a record (idempotent).
 * The shared seam behind /open and the sub-item routes: enforces the mount ACL,
 * reads the row, upserts the record-note (recordNoteId), and returns the note id
 * + the mount/auth context the caller needs to keep going.
 */
async function ensureRecordNote(dbId, table, pk, request, config, fetchImpl) {
	const { authContext, mount, member } = await resolveAccessibleMount(request, dbId, config, fetchImpl);
	// The RECORD read is gated like every other read of a mounted database. The note
	// MIRROR row written below is the caller's own page, so it stays allowed for a
	// viewer: that write is on their own note, not on the database.
	if (!canReadDatabase(member)) throw databasePermissionError('read');
	const row = await fetchRecordRow(dbId, table, pk, mount.engine, config, fetchImpl);
	if (!row) throw Object.assign(new Error('Record not found.'), { status: 404 });
	const body = recordNotePageBody({
		dbId, table, pk, row,
		engine: mount.engine,
		workspaceId: mount.workspace_id,
		userId: authContext.userId,
		now: new Date().toISOString(),
	});
	// Insert-if-absent, else refresh ONLY the record-derived fields: rewriting the whole body
	// re-stamped the owner and wiped the content people wrote in the note on every open.
	// Ponytail: a concurrent first open is absorbed by on_conflict + ignore-duplicates (the
	// loser writes nothing) — proven against the test harness, not a live PostgREST.
	const stored = await fetchRecordNoteMirror(body.id, config, fetchImpl);
	if (!stored) {
		await bumpAccessAfter(baasRest(config, fetchImpl, 'osionos_pages?on_conflict=id', {
			method: 'POST',
			body,
			prefer: 'resolution=ignore-duplicates,return=minimal',
		}), { workspaceId: mount.workspace_id });
		return { noteId: body.id, mount, authContext };
	}
	const refresh = recordNoteRefresh(stored, body);
	if (refresh) {
		await baasRest(config, fetchImpl, `osionos_pages?id=eq.${body.id}`, { method: 'PATCH', body: refresh, prefer: 'return=minimal' });
	}
	return { noteId: body.id, mount, authContext };
}

async function fetchRecordNoteMirror(noteId, config, fetchImpl) {
	const query = postgrestQuery({ id: `eq.${noteId}`, select: 'id,title,properties', limit: '1' });
	const rows = await baasRest(config, fetchImpl, `osionos_pages?${query}`);
	return Array.isArray(rows) ? rows[0] ?? null : null;
}

/**
 * POST /api/records/:dbId/:table/:pk/open — resolve-or-create the linked note (idempotent),
 * then answer exactly what GET /api/pages/<noteId> answers the caller.
 */
async function handleRecordOpen(match, request, response, config, fetchImpl) {
	const dbId = requireUuid(decodeURIComponent(match[1]), 'dbId');
	const table = safeText(decodeURIComponent(match[2]), 120);
	const pk = safeText(decodeURIComponent(match[3]), 220);
	if (!table || !pk) throw Object.assign(new Error('table and pk are required.'), { status: 422 });
	const { noteId } = await ensureRecordNote(dbId, table, pk, request, config, fetchImpl);
	const { row } = await readablePageAccess(request, noteId, 'read', config, fetchImpl);
	json(response, 200, pageRowToEntry(row), config);
	return true;
}

/**
 * GET /api/records/:dbId/:table/:pk/subitems — the caller's hand-created
 * sub-item notes nested under the record-note. Owner-scoped (private by default;
 * the record-note model is owner-stamped). The parent note need not exist yet —
 * an empty list is the natural answer.
 * ponytail: owner-scoped (personal annotations) — drop owner_id for shared sub-items.
 */
async function handleRecordSubitemsList(match, request, response, config, fetchImpl) {
	const dbId = requireUuid(decodeURIComponent(match[1]), 'dbId');
	const table = safeText(decodeURIComponent(match[2]), 120);
	const pk = safeText(decodeURIComponent(match[3]), 220);
	if (!table || !pk) throw Object.assign(new Error('table and pk are required.'), { status: 422 });
	const { authContext, member } = await resolveAccessibleMount(request, dbId, config, fetchImpl);
	if (!canReadDatabase(member)) throw databasePermissionError('read');
	const parentNoteId = recordNoteId(dbId, table, pk);
	const childRows = await baasRest(config, fetchImpl, `osionos_pages?${postgrestQuery({
		parent_page_id: `eq.${parentNoteId}`,
		owner_id: `eq.${authContext.userId}`,
		archived_at: 'is.null',
		order: 'created_at.asc',
	})}`);
	// Child notes are page rows: they take the same inherited decision as any other page.
	const loader = createPageAccessLoader(authContext, config, fetchImpl);
	const visibleChildren = await filterPageRowsForAccess(Array.isArray(childRows) ? childRows : [], authContext, loader);
	json(response, 200, {
		dbId, table, pk, parentNoteId,
		children: pageRowsToEntries(visibleChildren),
	}, config);
	return true;
}

/**
 * POST /api/records/:dbId/:table/:pk/subitems — create a child note (ensures the
 * record-note first). The sub-item is the CALLER'S own editable note, so it lands
 * in a workspace the caller controls (body `workspaceId`, verified for create),
 * NOT the mount's workspace — which may be a read-only seed where the standard
 * page DELETE/PATCH ACL would later 403. It links cross-workspace to the shared
 * record-note via parent_page_id.
 */
async function handleRecordSubitemCreate(match, request, response, config, fetchImpl) {
	const dbId = requireUuid(decodeURIComponent(match[1]), 'dbId');
	const table = safeText(decodeURIComponent(match[2]), 120);
	const pk = safeText(decodeURIComponent(match[3]), 220);
	if (!table || !pk) throw Object.assign(new Error('table and pk are required.'), { status: 422 });
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES).catch(() => ({}));
	const safe = payload && typeof payload === 'object' ? payload : {};
	const access = await requireWorkspaceAccess(request, safe.workspaceId, 'create', config, fetchImpl);
	const { noteId } = await ensureRecordNote(dbId, table, pk, request, config, fetchImpl);
	// The sub-item nests under the note: a note the caller cannot read (or reach through its
	// workspace) refuses it with the page create's parent 404.
	await readablePageAccess(request, noteId, 'read', config, fetchImpl).catch((error) => {
		throw error?.status === 403 || error?.status === 404 ? parentPageNotFound() : error;
	});
	const body = recordSubitemNoteBody({
		id: randomUUID(),
		parentNoteId: noteId,
		workspaceId: access.workspaceId,
		userId: access.userId,
		title: safeText(safe.title, 200),
		icon: safeText(safe.icon, 80),
		properties: safeJsonArray(safe.properties),
		content: validatedPageContent(safe.content),
		now: new Date().toISOString(),
	});
	const created = await bumpAccessAfter(baasRest(config, fetchImpl, 'osionos_pages', {
		method: 'POST',
		body,
		prefer: 'return=representation',
	}), { workspaceId: access.workspaceId });
	json(response, 201, pageRowToEntry(Array.isArray(created) ? created[0] : created), config);
	return true;
}

const RECORD_PATH = /^\/api\/records\/([^/]+)\/([^/]+)\/([^/]+?)(\/open|\/subitems)?$/;

async function handleRecordsGet(url, request, response, config, fetchImpl) {
	const match = RECORD_PATH.exec(url.pathname);
	if (!match) return false;
	if (match[4] === '/subitems') return handleRecordSubitemsList(match, request, response, config, fetchImpl);
	if (match[4]) return false;
	return handleRecordRead(match, request, response, config, fetchImpl);
}

async function handleRecordsPost(url, request, response, config, fetchImpl) {
	const match = RECORD_PATH.exec(url.pathname);
	if (!match || !match[4]) return false;
	if (match[4] === '/subitems') return handleRecordSubitemCreate(match, request, response, config, fetchImpl);
	return handleRecordOpen(match, request, response, config, fetchImpl);
}

// ── Live databases (Databases navigator) ────────────────────────────────────
// The browser CANNOT reach /admin/v1/databases or /query/v1/:dbId/schema through
// Kong (anon key → 401). The bridge proxies these server-side: list via the
// adapter-registry (tenant-scoped), schema + rows via the query-router with the
// tenant api-key. Gated by a valid app session.

const DB_SCHEMA_PATH = /^\/api\/databases\/([^/]+)\/schema$/;
const DB_PROBE_PATH = /^\/api\/databases\/([^/]+)\/probe$/;
const DB_ROWS_PATH = /^\/api\/databases\/([^/]+)\/tables\/([^/]+)$/;
const DB_DDL_PATH = /^\/api\/databases\/([^/]+)\/schema\/ddl$/;
const DB_SQLRO_PATH = /^\/api\/databases\/([^/]+)\/sql-ro$/;
const DB_DESCRIPTOR_PATH = /^\/api\/databases\/([^/]+)\/descriptor$/;
const DB_AUTOMATIONS_PATH = /^\/api\/databases\/([^/]+)\/automations$/;
// Full CRUD: reads (list/get/aggregate) + writes (insert/update/delete/upsert/
// batch). The query-router enforces per-engine capability and owner-scopes every
// write to the tenant; every route below ALSO enforces the per-user mount ACL
// (resolveAccessibleMount / accessibleMountIds) so a caller can only reach a
// database linked to a workspace they own or belong to — databases are personal
// to a user unless invited via osionos_workspace_members.
const DB_OPS = new Set(['list', 'get', 'aggregate', 'insert', 'update', 'delete', 'upsert', 'batch']);
// The read half of DB_OPS — the ops that answer from the table without changing it.
// Everything else in DB_OPS writes, and a write is gated on the write capability.
const DB_READ_OPS = new Set(['list', 'get', 'aggregate']);

/** GET /api/databases?tenant= — databases linked to a workspace the caller belongs to. */
async function handleDatabaseList(url, request, response, config, fetchImpl) {
	// Membership AND role scope: a caller only sees mounts linked to a workspace they
	// own or are a member of — NOT every database the tenant owns — and only the ones
	// whose membership may READ a database. (Also verifies the app session.)
	const allowed = await accessibleMountIds(request, config, fetchImpl);
	// Tenant id: the bridge's own env wins (secure); else the client hint
	// (`?tenant=`, from VITE_BAAS_TENANT_ID — single-tenant dev). The registry
	// returns only db NAMES; schema/rows still require the bridge's tenant
	// api-key, so a wrong hint can never read another tenant's data.
	const tenantId = config.baasTenantId || (url.searchParams.get('tenant') ?? '').trim();
	const rows = config.tenantMountsUrl
		? await baasTenantMountsGet(config, fetchImpl)
		: await baasRegistryGet(config, fetchImpl, '/databases', tenantId);
	const databases = (Array.isArray(rows) ? rows : [])
		.map((row) => ({
			dbId: typeof row?.id === 'string' ? row.id : (typeof row?.dbId === 'string' ? row.dbId : ''),
			name: typeof row?.name === 'string' && row.name ? row.name : String(row?.id ?? ''),
			engine: typeof row?.engine === 'string' && row.engine ? row.engine : 'unknown',
		}))
		.filter((database) => database.dbId && allowed.has(database.dbId));
	json(response, 200, { databases }, config);
	return true;
}

/** GET /api/databases/:dbId/schema — engine-agnostic schema via the query-router. */
// Caveat: a source that comes back is still reported unavailable for up to
// UNREACHABLE_SOURCE_TTL_MS; a schema read in that window answers from this memory, not
// from the engine. Lower the TTL if a revived mount must show sooner.
const UNREACHABLE_SOURCE_TTL_MS = 30_000;
const unreachableSources = new WeakMap();

function unreachableUntil(config) {
	let sources = unreachableSources.get(config);
	if (!sources) {
		sources = new Map();
		unreachableSources.set(config, sources);
	}
	return sources;
}

/** A mount whose engine did not answer is an expected state, not a fault: the browser
 *  logs every non-2xx as a console error and the app reads every mount's schema on each
 *  load. It answers 200 `unavailable`, and the client throws it as before. "Did not
 *  answer" is the 503 that engineFetchOrUnavailable and queryRouterStatus already make of
 *  a timeout, a refused connection or a failed data-plane forward. A broken body stays a
 *  502, and a bridge without query-router access stays a 503. */
function isUnreachableSource(error) {
	return error?.status === 503 && !/not configured/i.test(String(error?.message ?? ''));
}

function answerUnavailable(response, config, dbId, message) {
	json(response, 200, { dbId, tables: [], unavailable: true, message }, config);
	return true;
}

async function handleDatabaseSchema(match, request, response, config, fetchImpl) {
	const dbId = requireUuid(decodeURIComponent(match[1]), 'dbId');
	const { member, mount } = await resolveAccessibleMount(request, dbId, config, fetchImpl);
	// The schema is a READ of the database: it takes the read capability.
	if (!canReadDatabase(member)) throw databasePermissionError('read');
	const sources = unreachableUntil(config);
	const remembered = sources.get(dbId);
	if (remembered && remembered.until > Date.now()) return answerUnavailable(response, config, dbId, remembered.message);
	let schema;
	try {
		schema = await baasQueryGet(config, fetchImpl, `/${dbId}/schema`);
		sources.delete(dbId);
	} catch (error) {
		if (isUnreachableSource(error)) {
			const message = error instanceof Error ? error.message : 'The database did not answer.';
			sources.set(dbId, { until: Date.now() + UNREACHABLE_SOURCE_TTL_MS, message });
			return answerUnavailable(response, config, dbId, message);
		}
		// Schemaless engines (redis, …) reject introspection (422
		// unsupported_capability). The database still LISTS, with the tables its
		// workspace link names (bridge-schemaless-tables.mjs); the frontend flags
		// it via `capabilities.introspect`.
		const message = error instanceof Error ? error.message : '';
		if (/unsupported_capability|introspect/i.test(message)) {
			const tables = await linkedTablesSchema(mount?.tables, (table, limit) =>
				baasQueryPost(config, fetchImpl, queryRouterTablePath(dbId, table), { op: 'list', limit })
					.then((result) => result?.rows ?? result?.data ?? []));
			json(response, 200, { dbId, tables, capabilities: { introspect: false } }, config);
			return true;
		}
		throw error;
	}
	const base = schema && typeof schema === 'object' ? schema : { tables: [], engine: 'unknown' };
	json(response, 200, { dbId, ...base }, config);
	return true;
}

/** GET /api/databases/:dbId/probe — live engine version + TLS posture via the query-router. */
async function handleDatabaseProbe(match, request, response, config, fetchImpl) {
	const dbId = requireUuid(decodeURIComponent(match[1]), 'dbId');
	const { member } = await resolveAccessibleMount(request, dbId, config, fetchImpl);
	if (!canReadDatabase(member)) throw databasePermissionError('read');
	let probe;
	try {
		probe = await baasQueryGet(config, fetchImpl, `/${dbId}/probe`);
	} catch (error) {
		if (error?.status === 404) {
			json(response, 200, { dbId, available: false }, config);
			return true;
		}
		if (error?.status === 429) {
			json(response, 200, { dbId, available: false, retryAfter: 1 }, config);
			return true;
		}
		throw error;
	}
	const body = { dbId, available: true };
	for (const key of ['engine', 'server_version', 'tls', 'tls_version']) {
		if (typeof probe?.[key] === 'string') body[key] = probe[key];
	}
	json(response, 200, body, config);
	return true;
}

// The keys grobase's mount descriptor may carry (tenant-control GET .../mounts/{id}/descriptor).
// The bridge re-picks them so a future upstream field never reaches the browser unreviewed.
const DESCRIPTOR_KEYS = ['id', 'name', 'engine', 'isolation', 'credential_mode', 'location', 'host', 'port', 'file', 'database', 'tls', 'created_at', 'last_healthy_at'];
// The data plane's per-engine flags the UI may show (grobase data-plane-core capability.rs).
const CAPABILITY_FLAGS = ['read', 'write', 'upsert', 'batch', 'aggregate', 'introspect', 'schema_ddl', 'transactions'];
// Caveat: 5 min — a data plane redeployed with new engine features shows the old flags until
// then. A failed fetch is not cached, so an outage costs one query-router call per descriptor.
const CAPABILITIES_TTL_MS = 5 * 60 * 1000;
const capabilitiesCache = new WeakMap();

/** The closed boolean flag set the data plane advertises for `engine`, or null when it
 *  advertises nothing for it. Throws when the query-router cannot answer. */
async function engineCapabilities(config, fetchImpl, engine) {
	const now = Date.now();
	let cached = capabilitiesCache.get(config);
	if (!cached || cached.expiresAt <= now) {
		const payload = await baasQueryGet(config, fetchImpl, '/capabilities');
		const byEngine = new Map((Array.isArray(payload?.engines) ? payload.engines : [])
			.filter((entry) => typeof entry?.engine === 'string')
			.map((entry) => [entry.engine, entry.capabilities]));
		cached = { byEngine, expiresAt: now + CAPABILITIES_TTL_MS };
		capabilitiesCache.set(config, cached);
	}
	const caps = cached.byEngine.get(engine);
	if (!caps || typeof caps !== 'object') return null;
	return Object.fromEntries(CAPABILITY_FLAGS.filter((flag) => typeof caps[flag] === 'boolean').map((flag) => [flag, caps[flag]]));
}

/** GET /api/databases/:dbId/descriptor — where the mount's data lives (engine, host or
 *  file, database, requested TLS), credential-free. Gated like the schema: a READ. */
async function handleDatabaseDescriptor(match, request, response, config, fetchImpl) {
	const dbId = requireUuid(decodeURIComponent(match[1]), 'dbId');
	const { member } = await resolveAccessibleMount(request, dbId, config, fetchImpl);
	if (!canReadDatabase(member)) throw databasePermissionError('read');
	const raw = config.tenantMountsUrl
		? await baasTenantDescriptorGet(config, fetchImpl, dbId)
		: await baasRegistryGet(config, fetchImpl, `/databases/${dbId}/descriptor`, config.baasTenantId);
	const descriptor = Object.fromEntries(DESCRIPTOR_KEYS.filter((key) => raw && key in raw).map((key) => [key, raw[key]]));
	if (typeof descriptor.engine === 'string') {
		try {
			const capabilities = await engineCapabilities(config, fetchImpl, descriptor.engine);
			if (capabilities) descriptor.capabilities = capabilities;
		} catch (error) {
			console.warn(`[osionos-bridge] engine capabilities unavailable: ${error?.status ?? 'network'}`);
		}
	}
	json(response, 200, { dbId, descriptor }, config);
	return true;
}

/** GET|PUT /api/databases/:dbId/automations — the mount's server-side rules (O2).
 *  One grobase tenant key serves every workspace, so this ACL is the only isolation.
 *  Replacing the rules needs the DDL gate, not the row-write one: a rule fires on every
 *  member's writes, and its webhook action sends rows off the platform. */
async function handleDatabaseAutomations(match, request, response, config, fetchImpl) {
	const dbId = requireUuid(decodeURIComponent(match[1]), 'dbId');
	const { member } = await resolveAccessibleMount(request, dbId, config, fetchImpl);
	const replace = request.method === 'PUT';
	if (replace ? !canRunDdl(member) : !canReadDatabase(member)) throw databasePermissionError(replace ? 'write' : 'read');
	const path = `/${dbId}/automations`;
	if (!replace) {
		const answer = await baasQueryGet(config, fetchImpl, path);
		json(response, 200, { rules: Array.isArray(answer?.rules) ? answer.rules : [] }, config);
		return true;
	}
	const payload = await readJson(request).catch(() => null);
	if (!Array.isArray(payload?.rules)) throw Object.assign(new Error('rules must be an array.'), { status: 422 });
	const { status, body } = await baasQueryPassthrough(config, fetchImpl, path, { rules: payload.rules }, 'PUT');
	json(response, status || 502, body ?? {}, config);
	return true;
}

async function handleDatabasesPut(url, request, response, config, fetchImpl) {
	const automationsMatch = DB_AUTOMATIONS_PATH.exec(url.pathname);
	return automationsMatch ? handleDatabaseAutomations(automationsMatch, request, response, config, fetchImpl) : false;
}

/** POST /api/databases/:dbId/tables/:table — CRUD (list/get/aggregate/insert/
 *  update/delete/upsert/batch) via the query-router, status passed through. */
async function handleDatabaseRows(match, request, response, config, fetchImpl) {
	const dbId = requireUuid(decodeURIComponent(match[1]), 'dbId');
	const { member } = await resolveAccessibleMount(request, dbId, config, fetchImpl);
	const table = safeText(decodeURIComponent(match[2]), 120);
	if (!table) throw Object.assign(new Error('table is required.'), { status: 422 });
	const payload = await readJson(request).catch(() => ({}));
	const safe = payload && typeof payload === 'object' ? payload : {};
	// Reads AND writes. An unknown op falls back to a safe list; the status is
	// passed through so the write client can classify ok / conflict / rejected.
	const op = typeof safe.op === 'string' && DB_OPS.has(safe.op) ? safe.op : 'list';
	// The op is resolved BEFORE the gate, so the gate and the forwarded op can never
	// disagree: an unknown op falls back to a list and is gated (and forwarded) as one.
	const read = DB_READ_OPS.has(op);
	if (read ? !canReadDatabase(member) : !canWriteDatabase(member)) throw databasePermissionError(read ? 'read' : 'write');
	// The table is in the URL path; the query-router's strict validator rejects a
	// redundant `resource` (and legacy `values`) the live-DB write client tags onto
	// update/delete/upsert ops — strip them so writes don't silently 400 and vanish.
	const { resource: _resource, values: _values, ...opBody } = safe;
	const { status, body } = await baasQueryPassthrough(config, fetchImpl, queryRouterTablePath(dbId, table), { ...opBody, op });
	json(response, status || 502, body ?? { rows: [], affected_rows: 0 }, config);
	return true;
}

/**
 * POST /api/databases/:dbId/sql-ro — run a read-only SQL query against a mount.
 * Double-gated: env OSIONOS_SQL_RO=1 here AND QUERY_ROUTER_SQL_RO on the
 * query-router (else 404 there). ACL via resolveAccessibleMount; the query-router
 * enforces the READ ONLY transaction + timeout + row cap.
 */
async function handleDatabaseSqlRo(match, request, response, config, fetchImpl) {
	if (process.env.OSIONOS_SQL_RO !== '1') throw Object.assign(new Error('Not found.'), { status: 404 });
	const dbId = requireUuid(decodeURIComponent(match[1]), 'dbId');
	const { member } = await resolveAccessibleMount(request, dbId, config, fetchImpl);
	// A read-only SQL query is a READ: it takes the read capability.
	if (!canReadDatabase(member)) throw databasePermissionError('read');
	const payload = await readJson(request).catch(() => ({}));
	const sql = payload && typeof payload.sql === 'string' ? payload.sql : '';
	if (!sql.trim()) throw Object.assign(new Error('sql is required.'), { status: 422 });
	const { status, body } = await baasQueryPassthrough(config, fetchImpl, `/${dbId}/sql-ro`, { sql });
	json(response, status || 502, body ?? { rows: [] }, config);
	return true;
}

/** POST /api/databases/txn — atomic multi-op transaction (mount dbId in the body). */
async function handleDatabaseTxn(request, response, config, fetchImpl) {
	const payload = await readJson(request).catch(() => ({}));
	const safe = payload && typeof payload === 'object' ? payload : {};
	const dbId = requireUuid(typeof safe.mount === 'string' ? safe.mount : '', 'mount');
	const { member } = await resolveAccessibleMount(request, dbId, config, fetchImpl);
	// A transaction may carry writes, so it takes the WRITE capability.
	if (!canWriteDatabase(member)) throw databasePermissionError('write');
	const { status, body } = await baasQueryPassthrough(config, fetchImpl, '/txn', safe);
	json(response, status || 502, body ?? {}, config);
	return true;
}

/** POST /api/databases/:dbId/schema/ddl — add/drop/alter a column (DDL). */
async function handleDatabaseDdl(match, request, response, config, fetchImpl) {
	const dbId = requireUuid(decodeURIComponent(match[1]), 'dbId');
	const { member } = await resolveAccessibleMount(request, dbId, config, fetchImpl);
	// DDL changes the SHAPE of the database other members' rows live in, so it stays
	// with the workspace owner/admin. The bridge does not parse the op — the
	// query-router validates it (create_table, drop_table, add_column, drop_column,
	// alter_column_type).
	if (!canRunDdl(member)) throw databasePermissionError('write');
	const payload = await readJson(request).catch(() => ({}));
	const safe = payload && typeof payload === 'object' ? payload : {};
	const { status, body } = await baasQueryPassthrough(config, fetchImpl, `/${dbId}/schema/ddl`, safe);
	json(response, status || 502, body ?? {}, config);
	return true;
}

async function handleDatabasesGet(url, request, response, config, fetchImpl) {
	if (url.pathname === '/api/databases') return handleDatabaseList(url, request, response, config, fetchImpl);
	const schemaMatch = DB_SCHEMA_PATH.exec(url.pathname);
	if (schemaMatch) return handleDatabaseSchema(schemaMatch, request, response, config, fetchImpl);
	const probeMatch = DB_PROBE_PATH.exec(url.pathname);
	if (probeMatch) return handleDatabaseProbe(probeMatch, request, response, config, fetchImpl);
	const descriptorMatch = DB_DESCRIPTOR_PATH.exec(url.pathname);
	if (descriptorMatch) return handleDatabaseDescriptor(descriptorMatch, request, response, config, fetchImpl);
	const automationsMatch = DB_AUTOMATIONS_PATH.exec(url.pathname);
	if (automationsMatch) return handleDatabaseAutomations(automationsMatch, request, response, config, fetchImpl);
	return false;
}

async function handleDatabasesPost(url, request, response, config, fetchImpl) {
	if (url.pathname === '/api/databases/txn') return handleDatabaseTxn(request, response, config, fetchImpl);
	const ddlMatch = DB_DDL_PATH.exec(url.pathname);
	if (ddlMatch) return handleDatabaseDdl(ddlMatch, request, response, config, fetchImpl);
	const sqlRoMatch = DB_SQLRO_PATH.exec(url.pathname);
	if (sqlRoMatch) return handleDatabaseSqlRo(sqlRoMatch, request, response, config, fetchImpl);
	const rowsMatch = DB_ROWS_PATH.exec(url.pathname);
	if (rowsMatch) return handleDatabaseRows(rowsMatch, request, response, config, fetchImpl);
	return false;
}

async function handleGraphPages(url, request, response, config, fetchImpl) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const requested = url.searchParams.get('workspaceId');
	const scopeAll = url.searchParams.get('scope') === 'all';
	// The workspaces the caller may read, LIVE (C98). Default = the requested
	// workspace only (workspace-scoped); `scope=all` = every workspace the
	// session may read now; a workspace the session can't access yields none.
	const accessible = await callerWorkspaces(authContext, config, fetchImpl);
	const workspaceIds = scopeAll
		? accessible
		: requested
			? (accessible.includes(requested) ? [requested] : [])
			: accessible;
	json(response, 200, await readablePageGraph(workspaceIds, authContext, config, fetchImpl), config);
	return true;
}

// ── Favorites (per-user starred pages) ──────────────────────────────────────
export function favoritePageIdFromPath(pathname) {
	const match = /^\/api\/favorites\/([^/]+)$/.exec(pathname);
	if (!match) return '';
	return requireUuid(decodeURIComponent(match[1]), 'pageId');
}

// Most-recent first; a list longer than this is truncated, not paginated.
const FAVORITES_LIST_LIMIT = 200;

/** The favorites' auth rows keyed by lower-cased id, read idChunks at a time; a failed chunk or a bad id leaves its pages absent. */
async function favoriteAuthRows(favoriteIds, config, fetchImpl) {
	const ids = [];
	for (const pageId of favoriteIds) {
		try { ids.push(requireUuid(pageId, 'pageId').toLowerCase()); } catch { /* not a page id */ }
	}
	const byId = new Map();
	for (const chunk of idChunks([...new Set(ids)])) {
		const path = `osionos_pages?${inFilter('id', chunk)}&select=${PAGE_AUTH_SELECT}`;
		let rows;
		try {
			rows = await baasRest(config, fetchImpl, path);
		} catch (error) {
			if (!isBaasFailure(error)) throw error;
			continue; // fail closed: this chunk's pages stay absent
		}
		for (const row of Array.isArray(rows) ? rows : []) byId.set(String(row.id).toLowerCase(), row);
	}
	return byId;
}

/** GET /api/favorites — the session user's starred page ids (most-recent first). */
async function handleFavoritesList(request, response, config, fetchImpl) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const query = postgrestQuery({ user_id: `eq.${authContext.userId}`, select: 'page_id', order: 'created_at.desc', limit: String(FAVORITES_LIST_LIMIT) });
	const rows = await baasRest(config, fetchImpl, `osionos_page_favorites?${query}`);
	const favoriteIds = (Array.isArray(rows) ? rows : []).map((row) => row.page_id);
	// A page hidden by a no_access rule — on itself or an ancestor — is a missing id, so
	// it never shows in the caller's favorites even if it was starred before the rule landed.
	const authRows = await favoriteAuthRows(favoriteIds, config, fetchImpl);
	const loader = createPageAccessLoader(authContext, config, fetchImpl);
	const readableIds = [];
	for (const pageId of favoriteIds) {
		const row = authRows.get(String(pageId).toLowerCase());
		if (!row) continue;
		// C557: the owner shortcut is gone — an ex-member owner is a non-member, and
		// pageLevelForRow returns 'none'. A current owner-member gets full_access.
		if (await pageLevelForRow(row, authContext, loader) !== 'none') readableIds.push(pageId);
	}
	json(response, 200, { ok: true, pageIds: readableIds }, config);
	return true;
}

/** POST /api/favorites {pageId} — star a page the caller can read (idempotent). */
async function handleFavoriteAdd(request, response, config, fetchImpl) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const pageId = requireUuid(payload.pageId, 'pageId');
	const row = await fetchPageAuthRow(pageId, config, fetchImpl);
	if (!row) throw pageNotFound();
	// A page hidden by a no_access rule is a missing id, so a caller cannot favourite
	// a page they are not allowed to see. A rule decides the level; the owner exemption
	// inside pageLevelForRow needs a live membership (C557).
	const level = await pageLevelForRow(row, authContext, createPageAccessLoader(authContext, config, fetchImpl));
	requireReadablePage(row, authContext.userId, level);
	await ownerOrWorkspaceAccess(request, row, 'read', config, fetchImpl);
	await baasRest(config, fetchImpl, 'osionos_page_favorites', {
		method: 'POST',
		body: { user_id: authContext.userId, page_id: pageId },
		prefer: 'resolution=merge-duplicates,return=minimal',
	});
	json(response, 200, { ok: true, pageId }, config);
	return true;
}

/** DELETE /api/favorites/:pageId — unstar (idempotent). */
async function handleFavoriteDelete(url, request, response, config, fetchImpl) {
	const pageId = favoritePageIdFromPath(url.pathname);
	if (!pageId) return false;
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	await baasRest(config, fetchImpl,
		`osionos_page_favorites?user_id=eq.${authContext.userId}&page_id=eq.${pageId}`,
		{ method: 'DELETE', prefer: 'return=minimal' });
	json(response, 200, { ok: true, pageId }, config);
	return true;
}

function backlinkRefsFromRows(rows) {
	return (Array.isArray(rows) ? rows : []).map((row) => ({ id: row.id, title: row.title || 'Untitled', icon: row.icon ?? null }));
}

// The columns the access decision needs, besides the ref itself. workspace_id is what
// groups a backlink by its workspace, so its rules and parent chain can be loaded once.
const BACKLINK_SELECT = 'id,title,icon,owner_id,workspace_id,visibility,collaborators';

/**
 * GET /api/pages/:id/backlinks — inline [[page:]] backlinks + unlinked mentions.
 * `linked` = pages (in a workspace the caller can access) that link to :id.
 * `mentions` = pages whose title/body match :id's title (FTS) but don't link it.
 * Both lists, and :id itself, hold only pages the caller may read.
 */
async function handlePageBacklinks(url, request, response, config, fetchImpl) {
	const pageId = pageSubresourceIdFromPath(url.pathname, 'backlinks');
	if (!pageId) return false;
	// The page itself: every refusal is the 404 of a missing id (C101, C134) — a 403 for a
	// workspace the caller left would tell them the page exists.
	const { authContext, row } = await readablePageAccess(request, pageId, 'read', config, fetchImpl);
	// The workspaces the caller may read, LIVE (C98).
	const accessible = await callerWorkspaces(authContext, config, fetchImpl);
	// An archived page has no connections: it is not in the graph either, and its backlinks
	// would tell what the archive took out.
	if (row.archived_at || !canReadPageRowAsMember(row, authContext.userId, accessible)) throw pageNotFound();
	// The links, read live through the ONE edge-read module (C99): both ends are
	// checked against their live page row, and the workspace of an edge row is
	// never the workspace of the ACL.
	const { links, rows: linkRows } = await readLinkEdges(
		(rpc, body) => baasRest(config, fetchImpl, `rpc/${rpc}`, { method: 'POST', body }),
		{ targetIds: [pageId], userId: authContext.userId, workspaces: accessible },
	).catch(() => ({ links: [], rows: new Map() }));
	const sourceIds = [...new Set(links.map((link) => link.source).filter((id) => id && id !== pageId))];
	// Both lists go through the ONE decision, ancestors included: a backlink or mention of
	// a page under a no_access ancestor never reaches the caller (C510/C512).
	const loader = createPageAccessLoader(authContext, config, fetchImpl);
	const linkedRows = sourceIds.map((id) => linkRows.get(String(id).toLowerCase())).filter(Boolean);
	const linked = backlinkRefsFromRows(await filterPageRowsForAccess(linkedRows, authContext, loader));
	const title = String(row.title || '').trim();
	let mentions = [];
	if (title) {
		const excluded = new Set([pageId, ...sourceIds]);
		// A title is usually a common word, so an unlinked mention only means something inside
		// the page's own workspace: `Sales` used to list shell scripts from the owner's other
		// workspaces (#261). The linked list above keeps every workspace: a link is explicit.
		// Caveat: limit=20 applies before the read filter, so mentions can under-report.
		const hits = (await readInChunks([row.workspace_id], async (chunk) => {
			const rows = await baasRest(config, fetchImpl, `osionos_pages?${inFilter('workspace_id', chunk)}&archived_at=is.null&search_doc=wfts(english).${encodeURIComponent(`"${title}"`)}&select=${BACKLINK_SELECT}&limit=20`).catch(() => []);
			return Array.isArray(rows) ? rows : [];
		})).flat();
		const readableHits = await filterPageRowsForAccess(hits, authContext, loader);
		mentions = backlinkRefsFromRows(readableHits.filter((hit) => !excluded.has(hit.id)).slice(0, 20));
	}
	json(response, 200, { ok: true, linked, mentions }, config);
	return true;
}

async function handlePagesGet(url, request, response, config, fetchImpl) {
	if (url.pathname === '/api/favorites') return handleFavoritesList(request, response, config, fetchImpl);
	if (await handlePageBacklinks(url, request, response, config, fetchImpl)) return true;
	if (await handleMarketplaceGet(url, request, response, config, fetchImpl)) return true;
	if (await handleObjectDatabasesGet(url, request, response, config, fetchImpl)) return true;
	if (await handleAppConnectionsGet(url, request, response, config, fetchImpl)) return true;
	if (await handleAppConnectionsOAuthCallback(url, request, response, config, fetchImpl)) return true;
	if (await handleDatabasesGet(url, request, response, config, fetchImpl)) return true;
	if (url.pathname === '/api/graph/data') {
		return handleGraphData(url, request, response, config, fetchImpl);
	}
	if (await handleRecordsGet(url, request, response, config, fetchImpl)) return true;
	if (url.pathname === '/api/graph/pages') {
		return handleGraphPages(url, request, response, config, fetchImpl);
	}
	if (url.pathname === '/api/pages/search') {
		return handlePageSearch(url, request, response, config, fetchImpl);
	}
	if (url.pathname === '/api/pages' || url.pathname === '/api/pages/all') {
		return handlePageList(url, request, response, config, fetchImpl);
	}
	if (await handlePageConfigRead(url, request, response, config, fetchImpl)) return true;
	return handlePageRead(url, request, response, config, fetchImpl);
}

/** Workspace ids with a members row; required mount checks answer 503 on a failed read. */
async function memberWorkspaceIds(userId, config, fetchImpl, { required = false } = {}) {
	try {
		const query = postgrestQuery({ user_id: `eq.${userId}`, select: 'workspace_id' });
		const rows = await baasRest(config, fetchImpl, `osionos_workspace_members?${query}`);
		return (Array.isArray(rows) ? rows : [])
			.map((row) => String(row.workspace_id))
			.filter((id) => UUID_REGEX.test(id));
	} catch (cause) {
		if (!required) return [];
		logMembershipCause('member-ids', cause);
		throw Object.assign(new Error('Workspace access could not be verified.', { cause }), { status: 503 });
	}
}

/**
 * The workspaces the caller may read, LIVE (C98).
 *
 * The caller's own private workspace — the one the token signs with the role
 * 'owner' — and the workspaces the members table holds for them RIGHT NOW. The
 * token's member list is never trusted: it was minted at login and lives for
 * an hour, so a removed member kept reading the workspace's private pages
 * until it expired. The rule is the shared one
 * (scripts/bridge-live-workspaces.mjs), the same the AI service uses.
 */
async function callerWorkspaces(authContext, config, fetchImpl) {
	return liveReadableWorkspaces({
		privateWorkspaceId: privateWorkspaceOf(authContext),
		memberWorkspaces: await memberWorkspaceIds(authContext.userId, config, fetchImpl),
	});
}

async function handleWorkspaceGet(url, request, response, config, fetchImpl) {
	if (url.pathname === '/api/workspaces') {
		const authContext = verifyAppSessionToken(bearerToken(request), config);
		// Surface org/teamspace workspaces (osionos_workspace_members) alongside
		// the token's private workspace so the app sidebar can hydrate them.
		const memberIds = await memberWorkspaceIds(authContext.userId, config, fetchImpl);
		const workspaceIds = [...new Set([...authContext.workspaceIds, ...memberIds])];
		json(response, 200, await listSessionWorkspaces({ ...authContext, workspaceIds }, config, fetchImpl), config);
		return true;
	}
	const match = /^\/api\/workspaces\/([^/]+)$/.exec(url.pathname);
	if (!match) return false;
	const workspaceId = requireUuid(decodeURIComponent(match[1]), 'workspaceId');
	// G6 F10: live membership like every other workspace route, so a member who joined after
	// the token was minted is not turned away by the token's frozen workspace list.
	const authContext = await requireWorkspaceAccess(request, workspaceId, 'read', config, fetchImpl);
	const workspaces = await listSessionWorkspaces({ ...authContext, workspaceIds: [workspaceId] }, config, fetchImpl);
	const workspace = workspaces.find((item) => item._id === workspaceId || item.id === workspaceId);
	if (!workspace) throw Object.assign(new Error('Workspace not found.'), { status: 404 });
	json(response, 200, workspace, config);
	return true;
}

// C156 (P6 builder retries): a create may carry its own page id, so a retry after a lost
// response replays instead of duplicating. Every insert is keyed (pageCreateRowFromPayload),
// so the transport's one resend after a proxy 502 is the same kind of replay. A primary-key
// conflict returns the existing page ONLY when it is the caller's own AND sits in the row's
// workspace under the row's parent: the same create, replayed. Any other conflict (someone
// else's id, or the caller's id elsewhere) is `{ conflict: true }`, which callers answer with
// one identical 409 that names nothing of the row, so the id cannot be used to probe or read
// another user's page. Workspace access and the parent check still run BEFORE the insert.
// Caveat: a replay whose page was moved or deleted between the two attempts is a 409 (moved)
// or a fresh insert (deleted forever), not the original answer.
const isKeyConflict = (error) => error?.upstreamStatus === 409 && String(error.upstreamText).includes('23505');

const isSameCreate = (existing, row) => sameId(existing.owner_id, row.owner_id)
	&& sameId(existing.workspace_id, row.workspace_id)
	&& (existing.parent_page_id == null ? row.parent_page_id == null : sameId(existing.parent_page_id, row.parent_page_id));

async function insertPageOnce(config, fetchImpl, row) {
	try {
		const rows = await bumpAccessAfter(baasRest(config, fetchImpl, 'osionos_pages', { method: 'POST', body: row, prefer: 'return=representation', idempotent: true }), { workspaceId: row.workspace_id });
		return { stored: Array.isArray(rows) ? rows[0] : rows, replayed: false };
	} catch (error) {
		const existing = isKeyConflict(error) ? await fetchPageRow(row.id, config, fetchImpl) : null;
		if (!existing) throw error;
		return isSameCreate(existing, row) ? { stored: existing, replayed: true } : { conflict: true };
	}
}

/** Who may create a page here: workspace `create`, then the parent (one 404 for every refusal). */
async function authorizePageCreate(request, payload, config, fetchImpl) {
	const workspaceId = requireUuid(payload.workspaceId, 'workspaceId');
	const token = verifyAppSessionToken(bearerToken(request), config);
	const memberRead = callerWorkspaceMember(token, workspaceId, config, fetchImpl);
	// The parent's reads start with the membership read, not after it (PC12); the refusals and
	// their order (403 before a malformed parentPageId's 422) are unchanged.
	const looksLikeParent = typeof payload.parentPageId === 'string' && UUID_REGEX.test(payload.parentPageId);
	const reads = looksLikeParent ? nestReads(token, payload.parentPageId, config, fetchImpl, workspaceId, memberRead) : null;
	const authContext = workspaceAccessContext(token, workspaceId, await memberRead, 'create');
	const parentPageId = optionalUuid(payload.parentPageId, 'parentPageId');
	if (parentPageId && !await canNestUnder(authContext, reads ?? nestReads(authContext, parentPageId, config, fetchImpl), config, fetchImpl)) throw parentPageNotFound();
	return authContext;
}

async function handlePageCreate(request, response, config, fetchImpl) {
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const authContext = await authorizePageCreate(request, payload, config, fetchImpl);
	const body = pageCreateRowFromPayload(payload, authContext);
	const outcome = await insertPageOnce(config, fetchImpl, body);
	if (outcome.conflict) {
		json(response, 409, { error: 'id_conflict' }, config);
		return true;
	}
	// C156: a client resending its own id is told 200 (already there). A bridge-minted id only
	// meets its own row through the transport's resend of this request, which is the create: 201.
	const clientReplay = outcome.replayed && typeof payload.id === 'string';
	json(response, clientReplay ? 200 : 201, pageRowToEntry(outcome.stored), config);
	return true;
}

async function handleWorkspaceValidate(request, response, config, fetchImpl) {
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const workspaceId = requireUuid(payload.workspaceId, 'workspaceId');
	const authContext = await requireWorkspaceAccess(request, workspaceId, normalizePermission(payload.permission), config, fetchImpl);
	json(response, 200, {
		ok: true,
		userId: authContext.userId,
		workspaceId: authContext.workspaceId,
		role: authContext.role,
		permissions: authContext.permissions,
	}, config);
	return true;
}

/**
 * The descendants an archive, restore or delete of `row` cascades to: exactly those the
 * caller's own PATCH/DELETE of that page would accept, judged with their membership in
 * the workspace — never with the owner context `row` was reached through, and with the
 * inherited rule level of each descendant (C551). The first descendant the caller may
 * not write refuses the WHOLE cascade with a 409: deleting the parent would silently
 * orphan (or, with a cascading FK, delete) a page the caller has no right to remove.
 * Auth columns are fetched for the descendant ids only; a descendant whose row is no
 * longer in `row`'s workspace by then (moved between the two reads) is skipped.
 * A truncated page-ref read (more than PAGE_ACCESS_MAX_PAGES rows) is a 503: a partial
 * map must never be taken for the whole subtree (C553).
 */
async function cascadeDescendantIds(request, row, permission, config, fetchImpl) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const { userId } = authContext;
	// The limit is PAGE_ACCESS_MAX_PAGES + 1, so one row over the cap proves truncation.
	const refs = await listWorkspacePageRefs(row.workspace_id, config, fetchImpl);
	if (!Array.isArray(refs) || refs.length > PAGE_ACCESS_MAX_PAGES) throw pageAccessUnavailable();
	const descendantIds = descendantPageIds(refs, row.id);
	if (descendantIds.length === 0) return [];
	const byId = new Map();
	for (const chunk of idChunks(descendantIds)) {
		const authRows = await baasRest(config, fetchImpl, `osionos_pages?${inFilter('id', chunk)}&select=${PAGE_AUTH_SELECT}`);
		for (const descendant of Array.isArray(authRows) ? authRows : []) byId.set(descendant.id, descendant);
	}
	// The caller's membership decides the no-rule case; a failed read is a 503 (C556).
	const member = await workspaceMemberRow(userId, row.workspace_id, config, fetchImpl).catch(() => {
		throw pageAccessUnavailable();
	});
	if (!member) throw pageNotFound();
	let memberAccess = null;
	try {
		memberAccess = workspaceAccessContext(authContext, row.workspace_id, member, permission);
	} catch (error) {
		if (error?.status !== 403) throw error;
	}
	const entry = await createPageAccessLoader(authContext, config, fetchImpl).entryFor(row.workspace_id);
	// Skip semantics (develop): a descendant the caller may not write is skipped, and a
	// skipped page keeps its whole subtree. The share rules (incl. inherited no_access)
	// now feed that decision: a level below can_edit skips (C551). Owner/admin
	// exemptions come from the evaluator.
	const keep = (descendant) => {
		if (!descendant || !sameId(descendant.workspace_id, row.workspace_id)) return false;
		const ruleLevel = pageRuleLevelFor(entry, descendant, userId);
		if (ruleLevel !== null && !shareGrantsWrite(ruleLevel)) return false;
		return mayMutatePage(descendant, userId, memberAccess, true);
	};
	return descendantPageIds(refs, row.id, (id) => keep(byId.get(id)));
}

// Ponytail: not atomic — a failure leaves a suffix (delete, archive) or a prefix (restore) of the BFS order applied; a retry finishes it. Edits between chunks are not serialized.
async function handlePageArchiveCascade(row, ids, archivedAt, config, fetchImpl) {
	if (ids.length === 0) return;
	const updatedAt = new Date().toISOString();
	for (const chunk of idChunks(ids)) {
		await bumpAccessAfter(baasRest(config, fetchImpl, `osionos_pages?${inFilter('id', chunk)}&workspace_id=eq.${row.workspace_id}`, {
			method: 'PATCH',
			body: { archived_at: archivedAt, updated_at: updatedAt },
			prefer: 'return=minimal',
		}), { workspaceId: row.workspace_id });
	}
}

/**
 * The version precondition of a page PATCH: `baseVersion` is the version the caller
 * last read. It is parsed as a plain non-negative integer BEFORE it is interpolated
 * into the PostgREST filter (that filter is string-built), so anything else is refused
 * with 400 and never reaches the BaaS. `null` = the payload carries none.
 */
function parseBaseVersion(payload) {
	if (!hasOwn(payload, 'baseVersion')) return null;
	const value = payload.baseVersion;
	if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
		throw Object.assign(new Error('baseVersion must be a non-negative integer.'), { status: 400 });
	}
	return value;
}

/** The row's version, as the answer carries it (null while the column is not there yet). */
function pageVersionOf(row) {
	// A row without the column has no `version` key at all, and a row whose column is
	// NULL has one — neither is a version: `Number(null)` is 0, and 0 would look like
	// "the first version" to every caller.
	if (row?.version === null || row?.version === undefined) return null;
	const version = Number(row.version);
	return Number.isSafeInteger(version) && version >= 0 ? version : null;
}

/**
 * The 409 a stale baseVersion answers. The server's own copy rides in `details`, the
 * channel the app's ApiError reads (packages/http-gate/src/client.ts), so the client
 * can merge without a second read.
 */
function versionConflict(current) {
	return Object.assign(new Error('This page changed since you loaded it. Reload it and try again.'), {
		status: 409,
		code: 'version_conflict',
		details: { version: pageVersionOf(current), content: Array.isArray(current?.content) ? current.content : [] },
	});
}

/**
 * The page's current version + content — the 409's details, and the comparison the
 * strict flag makes. It reads the `version` column, so it only runs on the paths
 * that already need it (a baseVersion, or the flag turned on).
 */
async function fetchPageVersionRow(pageId, config, fetchImpl) {
	const id = requireUuid(pageId, 'pageId');
	const query = postgrestQuery({ id: `eq.${id}`, select: 'version,content', limit: '1' });
	const rows = await baasRest(config, fetchImpl, `osionos_pages?${query}`);
	return Array.isArray(rows) ? rows[0] ?? null : null;
}

async function handlePageUpdate(url, request, response, config, fetchImpl, approvals) {
	const pageId = pageIdFromPath(url.pathname);
	if (!pageId) return false;
	// A request without a valid session is a 401 before its body is read.
	verifyAppSessionToken(bearerToken(request), config);
	// The body is read before the page: a baseVersion that is not a plain non-negative
	// integer is refused with 400 and NO BaaS call at all (C17).
	const requested = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const baseVersion = parseBaseVersion(requested);
	// baseVersion is a control field, not a page field: it never reaches the row
	// (pageUpdateRowFromPayload stays a whitelist) and never counts as "something to
	// write" for the sharing/parent checks below.
	const pagePayload = { ...requested };
	delete pagePayload.baseVersion;
	// Auth-only columns — the update path never reads existing.content/title. The read
	// check runs before any role check, so an unreadable page is a 404 for every role.
	// Ponytail: readability is decided on this row and not re-checked by the PATCH — an
	// owner who makes the page private between the two still has this one edit go through.
	const context = await pageWriteContext(request, pageId, config, fetchImpl);
	requireReadablePage(context.row, context.token.userId, context.level);
	// The page OWNER may update their own page even when the workspace gate would
	// deny — e.g. a record-note that landed in a read-only seed workspace (ac3e…)
	// reached via the live MOUNT, not via that workspace's page role. Matches the
	// config/action handlers (requirePageScopeAccess → ownerOrWorkspaceAccess).
	// requirePageWrite still runs, so a non-owner gains nothing (owner_id is
	// server-stamped — this never widens cross-user access).
	requirePageWrite(context, 'update');
	const existing = context.row;

	// Only the owner changes who may read the page; a non-owner's sharing keys are dropped
	// (listed in `ignored` when they differed) while the rest of the edit is still written.
	const sharingChecked = withoutForeignSharingChanges(pagePayload, existing, context.token.userId);
	const { payload: reachable, ignored } = await withoutUnreachableParent(withoutInvalidCoverSize(sharingChecked), existing, context.token, config, fetchImpl);
	const payload = await marketplacePagePayload(existing, reachable, config, fetchImpl, { ...approvals, request, session: context.token });
	if (Object.keys(payload).length === 0 && Object.keys(pagePayload).length > 0) {
		// Nothing left to write — not even updated_at, so the version did not move and
		// the caller's baseVersion stays valid (that is why no version is answered here).
		json(response, 200, { ok: true, ignored }, config);
		return true;
	}
	if (hasOwn(payload, 'workspaceId') && payload.workspaceId !== existing.workspace_id) {
		await requireWorkspaceAccess(request, payload.workspaceId, 'create', config, fetchImpl);
	}
	await requireNewCollaboratorsAreMembers(payload, existing, config, fetchImpl);
	// Strict mode (OSIONOS_PAGE_STRICT_VERSION=1): a content-bearing PATCH without a
	// baseVersion is compared against the stored content and refused when the two
	// differ. Off until every client sends a version.
	// The version this read saw is the write's precondition: the comparison alone
	// leaves a window open — a write that lands between the read and the PATCH would
	// be overwritten with the caller's (older) content.
	let strictVersion = null;
	if (baseVersion === null && config.strictPageVersion && hasOwn(payload, 'content')) {
		const current = await fetchPageVersionRow(pageId, config, fetchImpl);
		const stored = Array.isArray(current?.content) ? current.content : [];
		if (stableStringify(stored) !== stableStringify(safeJsonArray(payload.content))) throw versionConflict(current);
		strictVersion = pageVersionOf(current);
	}
	const updateRow = pageUpdateRowFromPayload(payload);
	// The version the write lands on: the caller's baseVersion, or the version the
	// strict path just read. Without one the write is the legacy request.
	const precondition = baseVersion ?? strictVersion;
	// A preconditioned write has to tell "0 rows" from "1 row" — under return=minimal
	// PostgREST answers 204 for both (C16) — so it asks for the representation, and
	// the answer carries the row's new version (C18). The select keeps that
	// representation to the one column the answer needs: without it PostgREST echoes
	// the whole row (the content JSONB and the search_doc tsvector) on every editor
	// flush — one PATCH per page every ~800 ms — to read one number.
	// A write with no precondition stays the legacy request — return=minimal, no
	// select — so it still works against a database that has no version column yet
	// (the migration ships separately): that request must never name the column.
	// The cascade guard must NOT depend on a returned row: gate the cascade on the
	// payload's archived_at, which is what we're applying.
	// An archive lands descendants before the root so a prefix is always a
	// consistent tree; a restore lands the root first for the same reason. With a
	// version precondition the row goes first: it is the atomic gate, and a stale
	// baseVersion must never reach a descendant.
	const carriesArchive = hasOwn(updateRow, 'archived_at');
	let cascadedIds = [];
	const cascade = async (archivedAt, deepestFirst) => {
		const descendantIds = await cascadeDescendantIds(request, existing, 'update', config, fetchImpl);
		await handlePageArchiveCascade(existing, deepestFirst ? [...descendantIds].reverse() : descendantIds, archivedAt, config, fetchImpl);
		cascadedIds = descendantIds;
	};
	if (carriesArchive && updateRow.archived_at !== null && precondition === null) await cascade(updateRow.archived_at, true);
	const filter = precondition === null ? `id=eq.${pageId}` : `id=eq.${pageId}&version=eq.${precondition}&select=version`;
	// A falsy scope bumps nothing: typing PATCHes content about every 800 ms and must not flush the cache.
	const accessScope = touchesPageAccess(updateRow) && { workspaceId: [existing.workspace_id, updateRow.workspace_id].filter(Boolean) };
	const updatedRows = await bumpAccessAfter(baasRest(config, fetchImpl, `osionos_pages?${filter}`, {
		method: 'PATCH',
		body: updateRow,
		prefer: precondition === null ? 'return=minimal' : 'return=representation',
	}), accessScope);
	const updated = Array.isArray(updatedRows) ? updatedRows[0] ?? null : null;
	if (precondition !== null && !updated) {
		// The row moved on: the version the write was pinned to is stale. The server's
		// copy comes with the 409 so the caller can merge without a second read.
		throw versionConflict(await fetchPageVersionRow(pageId, config, fetchImpl));
	}
	if (carriesArchive && updateRow.archived_at === null) await cascade(updateRow.archived_at, false);
	if (carriesArchive && updateRow.archived_at !== null && precondition !== null) await cascade(updateRow.archived_at, true);
	// Only the owner's write keeps a `collaborators` key (withoutForeignSharingChanges).
	if (Object.hasOwn(payload, 'collaborators')) {
		const workspaceId = Object.hasOwn(updateRow, 'workspace_id') ? updateRow.workspace_id : existing.workspace_id;
		await publishPageAccess({ workspaceId, pageId, before: existing.collaborators, after: payload.collaborators, fetchImpl });
	}
	// updated_at is stamped by pageUpdateRowFromPayload (no BEFORE-UPDATE trigger on
	// osionos_pages), so the value we wrote IS the stored value — authoritative.
	json(response, 200, { ok: true, updatedAt: updateRow.updated_at, version: pageVersionOf(updated), ...(ignored.length > 0 ? { ignored } : {}), ...(carriesArchive ? { cascadedIds } : {}) }, config);
	return true;
}

// The append's shape: a bounded list of blocks, each with an id, and a retry-safe key.
const APPEND_MAX_BLOCKS = 100;
const APPEND_MAX_BYTES = 256 * 1024;
const APPEND_IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;

function appendBadRequest(message) {
	return Object.assign(new Error(message), { status: 400 });
}

/** The blocks an append carries: a non-empty list, each block an object with a string id. */
function requireAppendBlocks(value) {
	if (!Array.isArray(value) || value.length === 0) throw appendBadRequest('blocks must be a non-empty array.');
	if (value.length > APPEND_MAX_BLOCKS) throw appendBadRequest(`blocks must hold at most ${APPEND_MAX_BLOCKS} blocks.`);
	for (const block of value) {
		if (!block || typeof block !== 'object' || Array.isArray(block)) throw appendBadRequest('each block must be an object.');
		if (typeof block.id !== 'string' || block.id.trim() === '') throw appendBadRequest('each block must carry a string id.');
	}
	if (Buffer.byteLength(JSON.stringify(value), 'utf8') > APPEND_MAX_BYTES) throw appendBadRequest('blocks must be at most 256 KB.');
	return value;
}

/** The retry key: a retried append must land once, so the key is required and bounded. */
function requireAppendIdempotencyKey(value) {
	const key = typeof value === 'string' ? value : '';
	if (!APPEND_IDEMPOTENCY_KEY.test(key)) throw appendBadRequest('idempotencyKey must be 8-128 characters of [A-Za-z0-9_-].');
	return key;
}

/** The block the append lands after, or null for the end of the page. */
function requireAppendAfterBlockId(value) {
	if (value === undefined || value === null) return null;
	const after = safeText(value, 220);
	if (!after) throw appendBadRequest('afterBlockId must be a non-empty string.');
	return after;
}

/**
 * POST /api/pages/:id/blocks — an atomic server-side append.
 *
 * The append is a Postgres function reached by RPC (public.osionos_page_append), never
 * a PostgREST write of osionos_pages: the read-modify-write the bridge could do is a
 * lost update (C20). The permission path is the PATCH's own — the same read check, the
 * same EDIT check, the same 404 for a page the caller cannot read — and an archived
 * page is a 404 too: there is nothing to append to.
 */
async function handlePageBlocksAppend(url, request, response, config, fetchImpl) {
	const pageId = pageSubresourceIdFromPath(url.pathname, 'blocks');
	if (!pageId) return false;
	// A request without a valid session is a 401 before its body is read.
	verifyAppSessionToken(bearerToken(request), config);
	// The payload is checked before the page is fetched: an invalid append costs no
	// BaaS call at all.
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const blocks = requireAppendBlocks(payload.blocks);
	const idempotencyKey = requireAppendIdempotencyKey(payload.idempotencyKey);
	const afterBlockId = requireAppendAfterBlockId(payload.afterBlockId);
	const context = await pageWriteContext(request, pageId, config, fetchImpl);
	const existing = requireReadablePage(context.row, context.token.userId, context.level);
	requirePageWrite(context, 'update');
	if (existing.archived_at) throw pageNotFound();
	const rows = await baasRest(config, fetchImpl, 'rpc/osionos_page_append', {
		method: 'POST',
		body: {
			p_page_id: pageId,
			p_blocks: blocks,
			p_after_block_id: afterBlockId,
			p_idempotency_key: idempotencyKey,
		},
	});
	const result = Array.isArray(rows) ? rows[0] ?? null : rows;
	json(response, 200, {
		ok: true,
		version: pageVersionOf(result),
		content: Array.isArray(result?.content) ? result.content : [],
	}, config);
	return true;
}

async function handlePageConfigPatch(url, request, response, config, fetchImpl) {
	const pageId = pageSubresourceIdFromPath(url.pathname, 'config');
	if (!pageId) return false;
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const { authContext, workspaceId } = await requirePageScopeAccess(request, pageId, payload, 'update', config, fetchImpl);
	// Version snapshots are local-only (devil ruling 2026-10-28): dropped so old builds stop storing them.
	const { versions: _versions, ...sentConfig } = safeJsonObject(payload.config, 'config');
	// H3 HC18: the background is a closed union; null clears it.
	if (sentConfig.background !== undefined && sentConfig.background !== null) {
		const checked = validateBackground(sentConfig.background, 'page');
		if (!checked.ok) throw Object.assign(new Error(checked.error), { status: 422 });
	}
	// A row is replaced whole: `merge` lets a caller holding one setting, the assistant,
	// change it without resetting the others.
	const stored = payload.merge === true ? await fetchPageConfigRow(pageId, authContext.userId, config, fetchImpl) : null;
	const pageConfig = { ...stored?.config, ...sentConfig };
	const rows = await baasRest(config, fetchImpl, 'osionos_page_configurations?on_conflict=user_id,page_id', {
		method: 'POST',
		body: {
			page_id: pageId,
			workspace_id: workspaceId,
			user_id: authContext.userId,
			config: pageConfig,
			updated_at: new Date().toISOString(),
		},
		prefer: 'resolution=merge-duplicates,return=representation',
	});
	const row = Array.isArray(rows) ? rows[0] : rows;
	json(response, 200, { ok: true, pageId, config: row?.config ?? pageConfig, updatedAt: row?.updated_at ?? null }, config);
	return true;
}

// ── Object databases (user-created `/database` blocks; id `db-<hex>`, source=adapter)
// Server-side, owner-isolated home for inline object databases that used to live
// only in browser localStorage. ONE row per (owner, db_key) holds the whole
// database slice (schema + views + records) as JSONB `state`. owner_id is stamped
// from the VERIFIED token, never the payload — the cross-account isolation gate.
const OBJECT_DB_KEY_MAX = 128;

async function handleObjectDatabasesGet(url, request, response, config, fetchImpl) {
	if (url.pathname !== '/api/object-databases') return false;
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	// Databases without a workspace predate the column: they stay listed in every
	// workspace until claimed, or a filtered read would hide them from their owner.
	const workspaceId = url.searchParams.get('workspaceId');
	const dbKey = safeText(url.searchParams.get('dbKey'), OBJECT_DB_KEY_MAX);
	const keyFilter = dbKey ? { db_key: `eq.${dbKey}` } : {};
	const workspaceFilter = workspaceId ? { or: `(workspace_id.eq.${requireUuid(workspaceId, 'workspaceId')},workspace_id.is.null)` } : {};
	const rows = await baasRest(config, fetchImpl,
		`osionos_object_databases?${postgrestQuery({ ...workspaceFilter, ...keyFilter, owner_id: `eq.${authContext.userId}`, select: 'db_key,title,state,workspace_id,updated_at' })}`);
	// Only a real [] is "no databases": anything else read as empty looks to the client like an
	// account that owns nothing (groot ADR 0051).
	if (!Array.isArray(rows)) throw baasFail('BaaS object-database list was not an array.');
	const databases = rows.map((row) => ({
		dbKey: row.db_key,
		title: row.title ?? 'Untitled',
		state: row.state ?? {},
		workspaceId: row.workspace_id ?? null,
		updatedAt: row.updated_at ?? null,
	}));
	json(response, 200, { databases }, config);
	return true;
}

async function handleObjectDatabasesUpsert(url, request, response, config, fetchImpl) {
	if (url.pathname !== '/api/object-databases') return false;
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const dbKey = safeText(payload.dbKey, OBJECT_DB_KEY_MAX);
	if (!dbKey) throw Object.assign(new Error('dbKey is required.'), { status: 422 });
	// workspace_id is optional metadata; keep it only if the caller may reach it.
	let workspaceId = null;
	if (payload.workspaceId) {
		const requested = requireUuid(payload.workspaceId, 'workspaceId');
		const accessible = new Set([...authContext.workspaceIds, ...(await memberWorkspaceIds(authContext.userId, config, fetchImpl))]);
		workspaceId = accessible.has(requested) ? requested : null;
	}
	// C156 (P6 builder): `ifAbsent: true` makes the call create-only: the insert carries no
	// on_conflict and no merge, so an existing (owner, db_key) answers 409 `db_exists` and
	// nothing is written. A replay of the caller's OWN create (same key, title, workspace)
	// answers 409 `db_exists` too, on purpose: the builder reads `db_exists` on a key it
	// minted itself as "already done". Do not turn it into a 200 that echoes the stored state.
	const createOnly = payload.ifAbsent === true;
	const incoming = validatedDatabaseState(payload.state);
	if (!createOnly) {
		const owner = encodeURIComponent(authContext.userId);
		const key = encodeURIComponent(dbKey);
		const found = await baasRest(config, fetchImpl, `osionos_object_databases?owner_id=eq.${owner}&db_key=eq.${key}&select=state&limit=1`, { method: 'GET' });
		if (wouldBlankDatabase(dbKey, incoming, found?.[0]?.state)) {
			json(response, 409, { error: 'db_exists' }, config);
			return true;
		}
	}
	let rows;
	try {
		rows = await baasRest(config, fetchImpl, createOnly ? 'osionos_object_databases' : 'osionos_object_databases?on_conflict=owner_id,db_key', {
			method: 'POST',
			body: {
				owner_id: authContext.userId,
				// A push that names no workspace must not clear the one the row has.
				...(workspaceId ? { workspace_id: workspaceId } : {}),
				db_key: dbKey,
				title: safeText(payload.title, 200) || 'Untitled',
				state: incoming,
				updated_at: new Date().toISOString(),
			},
			prefer: createOnly ? 'return=representation' : 'resolution=merge-duplicates,return=representation',
		});
	} catch (error) {
		if (createOnly && error?.upstreamStatus === 409 && String(error.upstreamText).includes('23505')) {
			json(response, 409, { error: 'db_exists' }, config);
			return true;
		}
		throw error;
	}
	const row = Array.isArray(rows) ? rows[0] : rows;
	// Nudge the owner's OTHER browsers/tabs to re-hydrate — cross-client realtime for
	// object DBs, which otherwise only pick up remote writes on a full reload. The
	// per-owner topic matches the token `sub` the client subscribes with. Best-effort.
	// `origin` is the pushing tab's own id, echoed so that tab skips its own nudge; it
	// reaches only this owner's topic, so a forged value can only mute the owner's tabs.
	const origin = typeof payload.origin === 'string' ? safeText(payload.origin, 64) : '';
	void publishRealtime({ topic: `objectdb:${authContext.userId}`, eventType: 'objectdb_changed', payload: { dbKey, userId: authContext.userId, ...(origin ? { origin } : {}) } });
	json(response, 200, { ok: true, dbKey, updatedAt: row?.updated_at ?? null }, config);
	return true;
}

async function handleObjectDatabasesDelete(url, request, response, config, fetchImpl) {
	const match = /^\/api\/object-databases\/([^/]+)$/.exec(url.pathname);
	if (!match) return false;
	const dbKey = safeText(decodeURIComponent(match[1]), OBJECT_DB_KEY_MAX);
	if (!dbKey) return false;
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	await baasRest(config, fetchImpl,
		`osionos_object_databases?${postgrestQuery({ owner_id: `eq.${authContext.userId}`, db_key: `eq.${dbKey}` })}`,
		{ method: 'DELETE', prefer: 'return=minimal' });
	void publishRealtime({ topic: `objectdb:${authContext.userId}`, eventType: 'objectdb_changed', payload: { dbKey, userId: authContext.userId } });
	json(response, 200, { ok: true, dbKey }, config);
	return true;
}

// ── App connections (Settings → Connections catalog) ────────────────────────
// One row per (owner, provider) in osionos_app_connections. owner_id is stamped
// from the verified app-session token, never trusted from the body — mirrors the
// object-databases handlers above. The frontend sends the PAGE app-session JWT
// (getActivePageJwt), the same `osionos_v1.` token these routes verify; the old
// tab used getActiveJwt(), which blanks for a bridge session, so it silently
// never reached the bridge (and also hit `/api/connections`, the social route).
const APP_CONNECTION_SELECT = 'id,owner_id,provider,label,scopes,status,external_account,connected_at,last_sync_at,created_at,updated_at,removed_at';

function mapConnectionRow(row) {
	if (!row) return null;
	return {
		_id: row.id,
		userId: row.owner_id ?? null,
		provider: row.provider,
		label: row.label ?? '',
		scopes: Array.isArray(row.scopes) ? row.scopes : [],
		status: row.status ?? 'connected',
		externalAccount: row.external_account ?? null,
		connectedAt: row.connected_at ?? null,
		lastSyncAt: row.last_sync_at ?? null,
		error: null,
		createdAt: row.created_at ?? null,
		updatedAt: row.updated_at ?? null,
		removedAt: row.removed_at ?? null,
	};
}

async function handleAppConnectionsGet(url, request, response, config, fetchImpl) {
	if (url.pathname !== '/api/app-connections') return false;
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const rows = await baasRest(config, fetchImpl,
		`osionos_app_connections?${postgrestQuery({ owner_id: `eq.${authContext.userId}`, removed_at: 'is.null', select: APP_CONNECTION_SELECT, order: 'connected_at.desc' })}`);
	const connections = (Array.isArray(rows) ? rows : []).map(mapConnectionRow).filter(Boolean);
	json(response, 200, { connections }, config);
	return true;
}

// Owner-scoped upsert on (owner_id, provider); revives a previously-removed row
// (removed_at → null). Shared by the manual "Add" (below) and the Google OAuth
// callback so both write an identical shape.
async function upsertAppConnection(config, fetchImpl, { ownerId, provider, label, scopes, status, externalAccount }) {
	const now = new Date().toISOString();
	const rows = await baasRest(config, fetchImpl, 'osionos_app_connections?on_conflict=owner_id,provider', {
		method: 'POST',
		body: {
			owner_id: ownerId,
			provider,
			label: label || provider,
			scopes: Array.isArray(scopes) ? scopes.slice(0, 40) : [],
			status: status || 'connected',
			external_account: externalAccount ?? null,
			connected_at: now,
			updated_at: now,
			removed_at: null,
		},
		prefer: 'resolution=merge-duplicates,return=representation',
	});
	return Array.isArray(rows) ? rows[0] : rows;
}

async function handleAppConnectionsUpsert(url, request, response, config, fetchImpl) {
	if (url.pathname !== '/api/app-connections') return false;
	const payload = await readJson(request);
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const provider = safeText(payload.provider, 80);
	if (!provider) throw Object.assign(new Error('provider is required.'), { status: 422 });
	const scopes = Array.isArray(payload.scopes)
		? payload.scopes.map((scope) => safeText(scope, 200)).filter(Boolean).slice(0, 40)
		: [];
	const row = await upsertAppConnection(config, fetchImpl, {
		ownerId: authContext.userId,
		provider,
		label: safeText(payload.label, 200),
		scopes,
		status: safeText(payload.status, 40),
		externalAccount: payload.externalAccount ? safeText(payload.externalAccount, 200) : null,
	});
	json(response, 200, { connection: mapConnectionRow(row) }, config);
	return true;
}

async function handleAppConnectionsDelete(url, request, response, config, fetchImpl) {
	const match = /^\/api\/app-connections\/([^/]+)$/.exec(url.pathname);
	if (!match) return false;
	const id = match[1];
	if (!UUID_REGEX.test(id)) throw Object.assign(new Error('connection id is invalid.'), { status: 422 });
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	await baasRest(config, fetchImpl,
		`osionos_app_connections?${postgrestQuery({ id: `eq.${id}`, owner_id: `eq.${authContext.userId}` })}`,
		{ method: 'DELETE', prefer: 'return=minimal' });
	json(response, 200, { ok: true, id }, config);
	return true;
}

// ── Google OAuth for the Connections catalog `live` apps ─────────────────────
// Ported from the Mail bridge (apps/mail/bridge/server.mjs): real Google consent
// + code exchange. The connection row keeps only the VERIFIED account email +
// granted scopes, NOT the refresh token — nothing in osionos consumes a
// connections-table Google token (Gmail/Calendar data have their own dedicated
// bridges), so persisting a live secret with no reader would be pure liability.
// ponytail: identity-only connection; add encrypted-token storage the day a
// feature actually calls Google through this row.
//
// State is a self-contained HMAC token (no server-side store): it binds owner +
// app + return URL + a short expiry, signed with the app-session secret. The
// browser callback carries no Authorization header, so this signed state is the
// ONLY anchor tying the code back to the account that started the flow.
const GOOGLE_OAUTH_APPS = {
	'google-calendar': { label: 'Google Calendar', scope: 'https://www.googleapis.com/auth/calendar' },
	'gmail': { label: 'Gmail', scope: 'https://www.googleapis.com/auth/gmail.modify' },
	'google-drive': { label: 'Google Drive', scope: 'https://www.googleapis.com/auth/drive.readonly' },
	'google-contacts': { label: 'Google Contacts', scope: 'https://www.googleapis.com/auth/contacts.readonly' },
};
const OAUTH_STATE_TTL_SECONDS = 600;

export function signOAuthState(payload, config) {
	if (!config.appSessionSecret) throw Object.assign(new Error('osionos app session secret is not configured.'), { status: 503 });
	const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
	const sig = createHmac('sha256', config.appSessionSecret).update(body).digest('base64url');
	return `${body}.${sig}`;
}

export function verifyOAuthState(state, config, now = Date.now()) {
	if (!config.appSessionSecret) throw Object.assign(new Error('osionos app session secret is not configured.'), { status: 503 });
	const [body, sig, extra] = safeText(state, 4096).split('.');
	if (!body || !sig || extra !== undefined) throw Object.assign(new Error('OAuth state is invalid.'), { status: 400 });
	const expected = createHmac('sha256', config.appSessionSecret).update(body).digest('base64url');
	if (!safeCompareText(sig, expected)) throw Object.assign(new Error('OAuth state signature is invalid.'), { status: 400 });
	let payload;
	try { payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); }
	catch { throw Object.assign(new Error('OAuth state payload is invalid.'), { status: 400 }); }
	if (!payload || typeof payload !== 'object' || !UUID_REGEX.test(String(payload.sub ?? '')) || !GOOGLE_OAUTH_APPS[payload.app]) {
		throw Object.assign(new Error('OAuth state payload is invalid.'), { status: 400 });
	}
	if (!Number.isFinite(Number(payload.exp)) || Number(payload.exp) <= Math.floor(now / 1000)) {
		throw Object.assign(new Error('OAuth state has expired.'), { status: 400 });
	}
	return payload;
}

function oauthSameOriginReturnTo(returnTo, config) {
	try {
		const parsed = new URL(safeText(returnTo, 2048));
		if (parsed.origin === new URL(config.appUrl).origin) return parsed.toString();
	} catch { /* fall through to the app root */ }
	return config.appUrl;
}

function oauthRedirect(response, config, returnTo, { error, connected } = {}) {
	const target = new URL(oauthSameOriginReturnTo(returnTo, config));
	if (error) target.searchParams.set('connection_error', error);
	else if (connected) target.searchParams.set('connected', connected);
	response.writeHead(302, { Location: target.toString() });
	response.end();
}

async function handleAppConnectionsOAuthStart(url, request, response, config) {
	const match = /^\/api\/app-connections\/oauth\/([^/]+)\/start$/.exec(url.pathname);
	if (!match) return false;
	const app = GOOGLE_OAUTH_APPS[match[1]];
	if (!app) throw Object.assign(new Error('Unknown OAuth app.'), { status: 404 });
	if (!config.googleClientId || !config.googleClientSecret) {
		throw Object.assign(new Error('Google OAuth is not configured on the bridge.'), { status: 503 });
	}
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const payload = await readJson(request).catch(() => ({}));
	const returnTo = oauthSameOriginReturnTo(payload.returnTo, config);
	const state = signOAuthState({ sub: authContext.userId, app: match[1], rt: returnTo, exp: Math.floor(Date.now() / 1000) + OAUTH_STATE_TTL_SECONDS }, config);
	const params = new URLSearchParams({
		client_id: config.googleClientId,
		redirect_uri: config.oauthRedirectUri,
		response_type: 'code',
		scope: `openid email ${app.scope}`,
		access_type: 'offline',
		prompt: 'consent',
		include_granted_scopes: 'true',
		state,
	});
	json(response, 200, { authorizeUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params}` }, config);
	return true;
}

async function exchangeGoogleCode(code, config, fetchImpl) {
	const res = await fetchWithTimeout(fetchImpl, 'https://oauth2.googleapis.com/token', {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			code,
			client_id: config.googleClientId,
			client_secret: config.googleClientSecret,
			redirect_uri: config.oauthRedirectUri,
			grant_type: 'authorization_code',
		}).toString(),
	}, 12000);
	if (!res.ok) throw new Error(`google token exchange failed: ${res.status}`);
	return res.json();
}

function emailFromIdToken(idToken) {
	if (typeof idToken !== 'string') return null;
	const parts = idToken.split('.');
	if (parts.length !== 3) return null;
	try {
		const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
		return typeof claims.email === 'string' ? claims.email.slice(0, 200) : null;
	} catch { return null; }
}

async function handleAppConnectionsOAuthCallback(url, request, response, config, fetchImpl) {
	if (url.pathname !== '/api/app-connections/oauth/callback') return false;
	const googleError = url.searchParams.get('error');
	if (googleError) { oauthRedirect(response, config, config.appUrl, { error: `google_${safeText(googleError, 80)}` }); return true; }
	let state;
	try { state = verifyOAuthState(url.searchParams.get('state'), config); }
	catch { oauthRedirect(response, config, config.appUrl, { error: 'invalid_state' }); return true; }
	const code = url.searchParams.get('code');
	if (!code) { oauthRedirect(response, config, state.rt, { error: 'missing_code' }); return true; }
	try {
		const tokens = await exchangeGoogleCode(code, config, fetchImpl);
		await upsertAppConnection(config, fetchImpl, {
			ownerId: state.sub,
			provider: state.app,
			label: GOOGLE_OAUTH_APPS[state.app].label,
			scopes: [GOOGLE_OAUTH_APPS[state.app].scope],
			status: 'connected',
			externalAccount: emailFromIdToken(tokens.id_token),
		});
		oauthRedirect(response, config, state.rt, { connected: state.app });
	} catch {
		oauthRedirect(response, config, state.rt, { error: 'exchange_failed' });
	}
	return true;
}

async function handlePageActionCreate(url, request, response, config, fetchImpl) {
	const pageId = pageSubresourceIdFromPath(url.pathname, 'actions');
	if (!pageId) return false;
	const payload = await readJson(request);
	const { authContext, workspaceId } = await requirePageScopeAccess(request, pageId, payload, 'update', config, fetchImpl);
	const action = safeText(payload.action, 80);
	if (!action) throw Object.assign(new Error('Page action is required.'), { status: 422 });
	const rows = await baasRest(config, fetchImpl, 'osionos_page_action_events', {
		method: 'POST',
		body: {
			page_id: pageId,
			workspace_id: workspaceId,
			user_id: authContext.userId,
			action,
			payload: safeJsonObject(payload.payload, 'payload'),
		},
		prefer: 'return=representation',
	});
	const row = Array.isArray(rows) ? rows[0] : rows;
	json(response, 201, { ok: true, eventId: row?.id ?? null, pageId, action }, config);
	return true;
}

async function handlePageTranslate(url, request, response, config, fetchImpl) {
	const pageId = pageSubresourceIdFromPath(url.pathname, 'translate');
	if (!pageId) return false;
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	// An unreadable page comes back as no row (requirePageScopeAccess): the request's own
	// payload is translated, exactly as for a nonexistent page, and its content never leaves.
	const { row: source } = await requirePageScopeAccess(request, pageId, payload, 'read', config, fetchImpl);
	const targetLocale = safeTranslationLocale(payload.targetLocale);
	const cache = new Map();
	const sourceTitle = source ? source.title : safeText(payload.title, 500);
	const sourceContent = source ? safeJsonArray(source.content) : safeJsonArray(payload.content);
	json(response, 200, {
		ok: true,
		pageId,
		targetLocale,
		translatedAt: new Date().toISOString(),
		title: await translateText(sourceTitle, targetLocale, config, fetchImpl, cache),
		content: await Promise.all(sourceContent.map((block) => translateBlock(block, targetLocale, config, fetchImpl, cache))),
	}, config);
	return true;
}

async function handlePageDelete(url, request, response, config, fetchImpl) {
	const pageId = pageIdFromPath(url.pathname);
	if (!pageId) return false;
	const context = await pageWriteContext(request, pageId, config, fetchImpl);
	requireReadablePage(context.row, context.token.userId, context.level);
	requirePageWrite(context, 'delete');
	const row = context.row;
	// Deepest first so a landed prefix never leaves a live page under a removed parent.
	// The root write carries the same workspace scope so a page that left the workspace between the read and the write is left alone.
	const descendantIds = await cascadeDescendantIds(request, row, 'delete', config, fetchImpl);
	for (const chunk of idChunks([...descendantIds].reverse())) {
		await bumpAccessAfter(baasRest(config, fetchImpl, `osionos_pages?${inFilter('id', chunk)}&workspace_id=eq.${row.workspace_id}`, {
			method: 'DELETE',
			prefer: 'return=minimal',
		}), { workspaceId: row.workspace_id });
	}
	await bumpAccessAfter(baasRest(config, fetchImpl, `osionos_pages?${inFilter('id', [pageId])}&workspace_id=eq.${row.workspace_id}`, {
		method: 'DELETE',
		prefer: 'return=minimal',
	}), { workspaceId: row.workspace_id });
	json(response, 200, { ok: true, deletedIds: [pageId, ...descendantIds] }, config);
	return true;
}

/**
 * POST /api/workspaces {name, slug} — create a workspace owned by the caller.
 * Inserts osionos_workspaces + the owner osionos_workspace_members row (which is
 * what grants access — no new token needed). The slug is made unique server-side.
 */
async function handleWorkspaceCreate(request, response, config, fetchImpl) {
	const authContext = verifyAppSessionToken(bearerToken(request), config);
	const payload = await readJson(request, PAGE_JSON_BODY_LIMIT_BYTES);
	const name = (safeText(payload.name, 120) || '').trim() || 'New workspace';
	const baseSlug = (safeText(payload.slug, 80) || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'workspace';
	const id = randomUUID();
	const slug = `${baseSlug}-${randomUUID().slice(0, 8)}`;
	const ownerPermissions = ['create', 'read', 'update', 'delete', 'admin'];
	const rows = await bumpAccessAfter(baasRest(config, fetchImpl, 'osionos_workspaces', {
		method: 'POST',
		body: { id, owner_id: authContext.userId, name, slug, source: 'bridge' },
		prefer: 'return=representation',
	}), { workspaceId: id });
	const row = Array.isArray(rows) && rows[0] ? rows[0] : { id, owner_id: authContext.userId, name, slug };
	await bumpAccessAfter(baasRest(config, fetchImpl, 'osionos_workspace_members?on_conflict=workspace_id,user_id', {
		method: 'POST',
		body: { workspace_id: id, user_id: authContext.userId, role: 'owner', permissions: ownerPermissions },
		prefer: 'resolution=ignore-duplicates,return=minimal',
	}), { workspaceId: id, userId: authContext.userId });
	json(response, 200, workspaceRowToEntry(row, { role: 'owner', permissions: ownerPermissions }), config);
	return true;
}

const handleFromMarkdown = createFromMarkdownRoute({
	authorizePageCreate, rowFromPayload: pageCreateRowFromPayload, insertPage: insertPageOnce, pageVersionOf, json,
});

async function handlePagesPost(url, request, response, config, fetchImpl, env = process.env) {
	if (url.pathname === '/api/workspaces') return handleWorkspaceCreate(request, response, config, fetchImpl);
	if (await handleMarketplacePost(url, request, response, config, fetchImpl, env)) return true;
	if (await handleObjectDatabasesUpsert(url, request, response, config, fetchImpl)) return true;
	if (await handleAppConnectionsUpsert(url, request, response, config, fetchImpl)) return true;
	if (await handleAppConnectionsOAuthStart(url, request, response, config)) return true;
	if (await handleDatabasesPost(url, request, response, config, fetchImpl)) return true;
	if (await handleRecordsPost(url, request, response, config, fetchImpl)) return true;
	if (url.pathname === '/api/favorites') return handleFavoriteAdd(request, response, config, fetchImpl);
	if (url.pathname === '/api/pages') return handlePageCreate(request, response, config, fetchImpl);
	if (await handleFromMarkdown(url, request, response, config, fetchImpl)) return true;
	if (url.pathname === '/api/auth/workspace/validate') return handleWorkspaceValidate(request, response, config, fetchImpl);
	if (await handlePageActionCreate(url, request, response, config, fetchImpl)) return true;
	if (await handlePageTranslate(url, request, response, config, fetchImpl)) return true;
	if (await handlePageBlocksAppend(url, request, response, config, fetchImpl)) return true;
	return false;
}

async function handleBridgeGet(url, request, response, config, fetchImpl) {
	if (url.pathname === '/api/auth/bridge/health') {
		json(response, 200, bridgeHealthState(config), config);
		return true;
	}
	if (url.pathname === '/api/geocode') {
		json(response, 200, await geocodePlaceName(url.searchParams.get('q') ?? '', fetchImpl), config);
		return true;
	}
	if (url.pathname === '/api/media/pixabay/videos') {
		await admitMediaRequest(request, config, 'media-search', MEDIA_SEARCH_LIMIT);
		json(response, 200, await searchCoverVideos({
			query: url.searchParams.get('query') ?? url.searchParams.get('q') ?? undefined,
			perPage: url.searchParams.get('perPage') ?? undefined,
			page: url.searchParams.get('page') ?? undefined,
		}, config, fetchImpl), config);
		return true;
	}
	if (url.pathname !== '/api/media/unsplash/search') return false;
	await admitMediaRequest(request, config, 'media-search', MEDIA_SEARCH_LIMIT);
	json(response, 200, await searchCoverPhotos({
		query: url.searchParams.get('query') ?? url.searchParams.get('q') ?? undefined,
		perPage: url.searchParams.get('perPage') ?? url.searchParams.get('per_page') ?? undefined,
		page: url.searchParams.get('page') ?? undefined,
		orientation: url.searchParams.get('orientation') ?? undefined,
	}, config, fetchImpl), config);
	return true;
}

async function handleBridgeSession(request, response, config, kv, pg, fetchImpl) {
	const rawPayload = await readJson(request);
	const payload = verifyBridgeRequest({
		headers: request.headers,
		payload: rawPayload,
		secret: config.sharedSecret,
		timestampSkewMs: config.timestampSkewMs,
	});
	// The jti is claimed only now: a bad signature never burns one.
	await claimBridgeReplay(kv, payload.jti, 2 * config.timestampSkewMs);
	json(response, 200, await createBridgeHandoff({ payload, config, kv, pg, fetchImpl }), config);
}

async function handleBridgeConsume(request, response, config, kv, pg) {
	const payload = await readJson(request);
	const token = safeText(payload.token, 512);
	if (!token) throw Object.assign(new Error('Bridge handoff token is required.'), { status: 422 });
	const consumed = await consumeHandoffToken(token, kv, sessionClock(config), config.appSessionSecret);
	await assertAccountNotRefused(platformRoleReader(pg), consumed.session.userId, sessionClock(config));
	// The row is written here, where the client metadata is the user's: the mint is a
	// server-to-server call from the gateway.
	const delivered = await recordDeliveredSession(config, pg, { request, accessToken: consumed.session.accessToken, authMethod: 'handoff', persona: consumed.persona });
	json(response, 200, deliveredAnswer(consumed, delivered), config);
}

function bridgeTokenFromRedirect(redirectUrl) {
	if (typeof redirectUrl !== 'string') return '';
	const hashIndex = redirectUrl.indexOf('#');
	if (hashIndex === -1) return '';
	return new URLSearchParams(redirectUrl.slice(hashIndex + 1)).get('bridge_token') ?? '';
}

// Appended, never replaced: the gateway rate-limits per client IP, and without
// this every app sign-in arrives from the bridge's own address and shares one bucket.
// Caveat: the incoming x-forwarded-for is client-controlled; how many trailing hops
// the gateway trusts is its own setting, not decided here.
function forwardedForHeader(request) {
	const incoming = String(request.headers['x-forwarded-for'] ?? '').trim();
	return [incoming, request.socket?.remoteAddress ?? ''].filter(Boolean).join(', ');
}

async function gatewayCall(fetchImpl, config, path, { headers = {}, body = '{}', forwardedFor = '' } = {}) {
	const res = await fetchWithTimeout(fetchImpl, `${config.gatewayUrl}${path}`, {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			accept: 'application/json',
			...(forwardedFor ? { 'x-forwarded-for': forwardedFor } : {}),
			...headers,
		},
		body,
	}, 12000);
	const data = await res.json().catch(() => ({}));
	return { res, data };
}

const NO_APP_SESSION = publicSentence('Could not establish the app session.');

// A gateway 409/429 is a refusal the user can act on, not an upstream outage, so it keeps its status.
function gatewaySessionError(res, data) {
	const status = res.status === 409 || res.status === 429 ? res.status : 502;
	const error = Object.assign(new Error(data.message || NO_APP_SESSION), { status });
	if (status === 502) return error;
	if (typeof data.error === 'string') error.code = data.error;
	if (status === 429) {
		const seconds = Number(res.headers.get('retry-after'));
		if (Number.isFinite(seconds) && seconds > 0) error.retryAfterSeconds = Math.trunc(seconds);
	}
	return error;
}

// The gateway mints a one-time handoff for a GoTrue access token; consuming it here makes the
// osionos session the app uses. The session row is written here, where the request's client
// metadata is the user's. `expectedUserId` refuses a session minted for someone else before it is recorded.
async function establishAppSession({ request, config, kv, pg, fetchImpl, gatewayToken, authMethod, expectedUserId = '' }) {
	const { res, data } = await gatewayCall(fetchImpl, config, '/api/auth/osionos-session', {
		headers: { authorization: `Bearer ${gatewayToken}` },
		forwardedFor: forwardedForHeader(request),
	});
	const bridgeToken = bridgeTokenFromRedirect(data.redirectUrl);
	if (!res.ok || !bridgeToken) throw gatewaySessionError(res, data);
	const consumed = await consumeHandoffToken(bridgeToken, kv, sessionClock(config), config.appSessionSecret);
	if (expectedUserId && consumed.session.userId !== expectedUserId) {
		throw Object.assign(new Error('The sign-in could not be verified; sign in again.'), { status: 401, code: 'invalid_provider_token' });
	}
	await assertAccountNotRefused(platformRoleReader(pg), consumed.session.userId, sessionClock(config));
	const delivered = await recordDeliveredSession(config, pg, { request, accessToken: consumed.session.accessToken, authMethod, persona: consumed.persona });
	return deliveredAnswer(consumed, delivered);
}

// The address the gateway would also attribute the request to: the configured header, else the socket peer.
function signInRemoteIp(request, config) {
	const header = config.clientIpHeader ? String(request.headers[config.clientIpHeader.toLowerCase()] ?? '') : '';
	return header.split(',')[0].trim() || (request.socket?.remoteAddress ?? '');
}

// Proxy the app's login/register to the hardened auth-gateway (server-side, so the
// gateway's website-only CORS does not apply), then mint + return the osionos
// session the app already consumes ({ user, accessToken, refreshToken }). Reuses
// the gateway hardening (lockout/policy) + its register-time workspace creation.
async function handleAuthProxy(url, request, response, config, kv, pg, fetchImpl) {
	if (!config.gatewayUrl) throw Object.assign(new Error('Auth gateway is not configured.'), { status: 503 });
	const payload = await readJson(request);
	const email = safeText(payload.email, 320).trim().toLowerCase();
	const password = safeText(payload.password, 512);
	if (!email || !password) throw Object.assign(new Error('Email and password are required.'), { status: 422 });
	const forwardedFor = forwardedForHeader(request);
	const turnstile = await resolveTurnstileToken(payload, { config, fetchImpl, remoteIp: signInRemoteIp(request, config) });
	const turnstileToken = turnstile.token;
	// Caveat: a trust delegation — the gateway skips its own check for this header, so it is sent
	// only after siteverify passed here, and is exactly as strong as OSIONOS_BRIDGE_SHARED_SECRET.
	const signedCall = (path, body) => gatewayCall(fetchImpl, config, path, {
		body: JSON.stringify(body),
		headers: turnstile.verified && config.sharedSecret ? { [TURNSTILE_PROOF_HEADER]: turnstileProof(config.sharedSecret, path, body) } : {},
		forwardedFor,
	});

	if (url.pathname === '/api/auth/register') {
		const rawName = safeText(payload.username ?? payload.name ?? email.split('@')[0], 64);
		const username = (rawName.replace(/[^\w.-]/g, '') || `user${Date.now()}`).slice(0, 32);
		const { res: rRes, data: rData } = await signedCall('/api/auth/register', { email, password, turnstileToken, profile: { username, confirmPassword: password } });
		if (!rRes.ok) { json(response, rRes.status || 422, { message: rData.message || 'Registration failed.' }, config); return; }
	}

	const { res: lRes, data: lData } = await signedCall('/api/auth/login', { email, password, turnstileToken });
	if (!lRes.ok || !lData.access_token) { json(response, lRes.status || 401, { message: lData.message || 'Invalid credentials.' }, config); return; }

	const consumed = await establishAppSession({ request, config, kv, pg, fetchImpl, gatewayToken: lData.access_token, authMethod: 'password' });
	json(response, 200, {
		user: { id: lData.user?.id ?? consumed.session.userId, email },
		accessToken: consumed.session.accessToken,
		// The gateway's own refresh token is dropped on purpose: the app refreshes through the bridge's rotating one.
		refreshToken: consumed.session.refreshToken,
		expiresAt: consumed.expiresAt,
		workspaceIds: Array.isArray(consumed.persona?.workspaceIds) ? consumed.persona.workspaceIds : [],
		...(consumed.session.mfaRequired ? { mfaRequired: true } : {}),
		session: consumed.session,
	}, config);
	config.activity?.emit(consumed.session, 'login', 'settings', null);
}

/** Reads the request to its end and refuses any byte: logout names its subject only through the token. */
async function requireEmptyBody(request) {
	let bytes = 0;
	for await (const chunk of request) {
		bytes += chunk.length;
		if (bytes > DEFAULT_JSON_BODY_LIMIT_BYTES) throw Object.assign(new Error('Request body too large.'), { status: 413 });
	}
	if (bytes > 0) throw Object.assign(new Error('Sign-out takes no request body.'), { status: 400, code: 'logout_body_not_allowed' });
}

/** Signs the caller out everywhere: every osionos_v1 token issued before now stops verifying. */
async function handleBridgeLogout(request, response, config, fetchImpl) {
	const clock = config.sessionCutoffs?.now ?? Date.now;
	const session = verifyAppSessionToken(bearerToken(request), config, clock(), { allowPendingMfa: true });
	await requireEmptyBody(request);
	const writtenAtMs = Math.floor(clock());
	await cutOffSessions(config, fetchImpl, session.userId, writtenAtMs);
	response.writeHead(204, {
		'cache-control': 'no-store',
		'access-control-allow-origin': config.allowedOrigin,
		'access-control-allow-credentials': 'true',
		vary: 'Origin',
	});
	response.end();
}

async function handleBridgePost(url, request, response, config, kv, pg, fetchImpl, env = process.env) {
	if (url.pathname === '/api/auth/bridge/logout') {
		await handleBridgeLogout(request, response, config, fetchImpl);
		return true;
	}
	if (url.pathname === EXCHANGE_PATH) {
		await handleAuthExchange(request, response, { config, kv, pg, fetchImpl, establishSession: (args) => establishAppSession({ ...args, config, kv, pg, fetchImpl }) });
		return true;
	}
	if (url.pathname === '/api/auth/login' || url.pathname === '/api/auth/register') {
		await handleAuthProxy(url, request, response, config, kv, pg, fetchImpl);
		return true;
	}
	// Database automations deliver webhooks server-side: the browser can't reach
	// arbitrary hosts (CORS) and the bridge must not become an SSRF proxy — HTTPS
	// only, public hosts only, 5s cap, response body discarded, no redirect
	// followed. The handler (bridge-automations-webhook.mjs) goes through the
	// same SSRF guard as the chat link preview.
	if (url.pathname === '/api/automations/webhook') {
		await handleAutomationWebhook({ verifySession: verifyAppSessionToken }, request, response, config);
		return true;
	}
	if (url.pathname === '/api/media/unsplash/download') {
		await admitMediaRequest(request, config, 'media-download', MEDIA_DOWNLOAD_LIMIT);
		const body = await readJson(request, MEDIA_DOWNLOAD_BODY_LIMIT_BYTES);
		json(response, 200, await trackUnsplashDownload(body?.downloadLocation, config, fetchImpl), config);
		return true;
	}
	if (await handlePagesPost(url, request, response, config, fetchImpl, env)) return true;
	if (url.pathname === '/api/auth/bridge/session') {
		await handleBridgeSession(request, response, config, kv, pg, fetchImpl);
		return true;
	}
	if (url.pathname !== '/api/auth/bridge/consume') return false;
	await handleBridgeConsume(request, response, config, kv, pg);
	return true;
}

async function handleBridgeRequest(request, response, context) {
	const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
	// Before the app's OPTIONS answer and the PAT gate: the whiteboard's v1 routes answer
	// another origin, and only its own token (bridge-whiteboard.mjs).
	if (await context.whiteboard?.(url, request, response, context.config)) return;
	if (request.method === 'OPTIONS') {
		writeOptionsResponse(response, context.config);
		return;
	}
	// A personal access token is exchanged for a masked internal session before any route reads it.
	if (await context.patGate(request, response, url, context.config)) return;
	// Workstream modules — each returns false when the path is not theirs:
	// in-chat AI agent (SSE), perms proxy (WS-C), page access requests (Plan A),
	// LiveKit tokens (WS-D), chat/profile/feed (WS-B).
	if (await context.social.agent(url, request, response, context.config)) return;
	if (await context.social.runner(url, request, response, context.config)) return;
	if (await context.social.ideToken(url, request, response, context.config)) return;
	if (await context.social.connector(url, request, response, context.config)) return;
		if (await context.social.oauth(url, request, response, context.config)) return;
	if (await context.social.perms(url, request, response, context.config)) return;
	if (await context.social.accessRequests(url, request, response, context.config)) return;
	if (await context.social.rtc(url, request, response, context.config)) return;
	if (await context.social.chat(url, request, response, context.config)) return;
	if (await context.social.notify(url, request, response, context.config)) return;
	if (await context.social.push(url, request, response, context.config)) return;
	if (await context.social.media(url, request, response, context.config)) return;
	if (await context.social.embed(url, request, response, context.config)) return;
	if (await context.social.tasks(url, request, response, context.config)) return;
	if (await context.social.comments(url, request, response, context.config)) return;
	if (await context.social.publicPages(url, request, response, context.config)) return;
	if (await context.social.community(url, request, response, context.config)) return;
	if (await context.social.profile(url, request, response, context.config)) return;
	if (await context.social.feed(url, request, response, context.config)) return;
	if (await context.social.personalization(url, request, response, context.config)) return;
	if (await context.social.recs(url, request, response, context.config)) return;
	if (await context.social.events(url, request, response, context.config)) return;
	if (await context.social.capabilities(url, request, response, context.config)) return;
	if (await context.social.issues(url, request, response, context.config)) return;
	if (await context.social.moderationConsole(url, request, response, context.config)) return;
	if (await context.social.recsHealth(url, request, response, context.config)) return;
	if (await context.social.social(url, request, response, context.config)) return;
	if (await context.social.collab(url, request, response, context.config)) return;
	if (await context.social.workspaceInvites(url, request, response, context.config)) return;
	if (await context.social.memberAttributes(url, request, response, context.config)) return;
	if (await context.social.realtimeToken(url, request, response, context.config)) return;
	// The account plane: one seam, and the modules behind it decide what is theirs.
	if (await context.social.account(url, request, response)) return;
	if (request.method === 'POST' && url.pathname === '/api/agent/claude/stream') {
		await handleClaudeAgentStream(request, response, context.config, context.spawnImpl);
		return;
	}
	if (request.method === 'GET' && await handleWorkspaceGet(url, request, response, context.config, context.fetchImpl)) return;
	if (request.method === 'GET' && await handlePagesGet(url, request, response, context.config, context.fetchImpl)) return;
	if (request.method === 'GET' && await handleBridgeGet(url, request, response, context.config, context.fetchImpl)) return;
	if (request.method === 'POST' && await handleBridgePost(
		url,
		request,
		response,
		context.config,
		context.kv,
		context.pg,
		context.fetchImpl,
		context.env,
	)) return;
	if (request.method === 'PUT' && await handleDatabasesPut(url, request, response, context.config, context.fetchImpl)) return;
	if (request.method === 'PATCH' && await handleMarketplacePatch(url, request, response, context.config, context.fetchImpl, { pg: context.pg, env: context.env })) return;
	if (request.method === 'PATCH' && await handlePageConfigPatch(url, request, response, context.config, context.fetchImpl)) return;
	if (request.method === 'PATCH' && await handlePageUpdate(url, request, response, context.config, context.fetchImpl, { pg: context.pg, env: context.env })) return;
	if (request.method === 'DELETE' && await handleFavoriteDelete(url, request, response, context.config, context.fetchImpl)) return;
	if (request.method === 'DELETE' && await handleObjectDatabasesDelete(url, request, response, context.config, context.fetchImpl)) return;
	if (request.method === 'DELETE' && await handleAppConnectionsDelete(url, request, response, context.config, context.fetchImpl)) return;
	if (request.method === 'DELETE' && await handleMarketplaceDelete(url, request, response, context.config, context.fetchImpl)) return;
	if (request.method === 'DELETE' && await handlePageDelete(url, request, response, context.config, context.fetchImpl)) return;
	json(response, 404, { ok: false, message: 'Not found.' }, context.config);
}

export function createBridgeServer(options = {}) {
	const baseConfig = options.config ?? configFromEnv();
	// One tracker per server, hung off the config every handler closes over; the per-request
	// copies (requestOriginConfig) spread it, so they share the same object.
	const sessionCutoffs = baseConfig.sessionCutoffs ?? sessionCutoffsFromConfig(baseConfig, { now: options.now, log: options.sessionCutoffLog });
	const { sessionRecords, sessionRevocations } = sessionStateFromConfig(baseConfig, { now: options.now, log: options.sessionCutoffLog });
	// A configured Redis is what makes the handoff and the replay markers shared; without one
	// the bridge keeps them in its own memory and can only ever be one replica.
	const kvRequired = baseConfig.redisUrl !== '';
	const kv = options.kv ?? createKv({ redisUrl: baseConfig.redisUrl, required: kvRequired, logger: options.kvLog });
	const config = { ...baseConfig, sessionCutoffs, sessionRecords, sessionRevocations, kvRequired, kv };
	// takeToken is module-level; binding the kv shares its buckets with every bridge on this Redis.
	const unbindRateLimit = kvRequired ? bindRateLimitStore(kv) : null;
	const meter = createRequestMeter({ enabled: options.perf ?? process.env.OSIONOS_BRIDGE_PERF === '1', baasUrl: config.baasUrl, log: options.perfLog });
	// Opt-in: proven only on the Funnel link path. Injected fetches (tests) never get one.
	const transport = !options.fetchImpl && process.env.OSIONOS_BAAS_KEEPALIVE === '1'
		? (options.createTransport ?? createBaasTransport)({ baasUrl: config.baasUrl })
		: null;
	const fetchImpl = countingFetch(meter.wrapFetch(options.fetchImpl ?? transport?.fetch ?? fetch), options.env ?? process.env);
	const spawnImpl = options.spawnImpl ?? spawn;
	// The env the moderation slice reads: the mode (OSIONOS_MODERATION_ACTIONS)
	// and the state flag (OSIONOS_MODERATION_STATE). A test injects its own.
	const env = options.env ?? process.env;
	const pg = options.pg ?? createPg({ config, env, fetchImpl, now: options.now });
	// Comments and publish reach a page through the same read rule as GET /api/pages/:id.
	const verifyPageAccess = (request, pageId, permission) => readablePageAccess(request, pageId, permission, config, fetchImpl);
	// The page-access filter injected into the sibling surfaces that own their page rows
	// (feed, profile, recs, reports): the SAME loader/evaluator as the page routes, never
	// a second copy (C550). `session` is the verified session (userId).
	const pageAccessFilter = pageAccessFilterFor(config, fetchImpl);
	// Standalone workstream handlers, created once. rtc keeps the sibling
	// contract (closes over the base config); chat/profile/feed additionally
	// accept the per-request (per-origin) config at dispatch time.
	const social = options.social ?? {
		agent: createAgentHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, pageAccessFilter }),
		runner: createRunnerHandler({ config, verifySession: verifyAppSessionToken, fetchImpl }),
		perms: createPermsHandler({ verifySession: verifyAppSessionToken, requireWorkspaceAccess, fetchImpl, createPageAccessLoader, pageLevelFor }),
		accessRequests: createPageAccessRequestsHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, createPageAccessLoader, pageLevelFor }),
		ideToken: createIdeTokenHandler({ config, verifySession: verifyAppSessionToken, env: process.env, fetchImpl, requireWorkspaceAccess, kv }),
		connector: createConnectorHandler({ config, verifySession: verifyAppSessionToken, fetchImpl }),
		oauth: createOAuthHandler({ config, verifySession: verifyAppSessionToken }),
		rtc: createRtcTokenHandler({ config, verifySession: verifyAppSessionToken, fetchImpl }),
		chat: createChatHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, env }),
		notify: createNotifyHandler({ config, verifySession: verifyAppSessionToken, fetchImpl }),
		push: createPushHandler({ config, verifySession: verifyAppSessionToken, fetchImpl }),
		media: createMediaHandler({
			config,
			verifySession: verifyAppSessionToken,
			fetchImpl,
			readPage: async (request, pageId, requestConfig) => (await readablePageAccess(request, pageId, 'read', requestConfig, fetchImpl)).row,
			readWorkspace: (userId, workspaceId, requestConfig) => readMemberWorkspace(userId, workspaceId, requestConfig, fetchImpl),
		}),
		embed: createEmbedHandler({ config, verifySession: verifyAppSessionToken }),
			tasks: createTasksHandler({ config, verifySession: verifyAppSessionToken, fetchImpl }),
			comments: createCommentsHandler({
				config, verifySession: verifyAppSessionToken, fetchImpl, verifyPageAccess, env,
				pageAccess: (request, pageId) => pageDiscussionAccess(request, pageId, config, fetchImpl),
			}),
			publicPages: createPublicHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, verifyPageAccess, env }),
			community: createCommunityHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, env }),
		profile: createProfileHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, kv, env, pageAccessFilter }),
		feed: createFeedHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, env, pageAccessFilter }),
		personalization: createPersonalizationHandler({ config, verifySession: verifyAppSessionToken, fetchImpl }),
		recs: createRecsHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, env, pageAccessFilter }),
		events: createEventsHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, env }),
		capabilities: createCapabilitiesHandler({ config, verifySession: verifyAppSessionToken, env }),
		issues: createIssuesHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, env }),
		moderationConsole: createModerationConsoleHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, env }),
		recsHealth: createRecsHealthHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, env }),
		social: createSocialHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, kv, pageAccessFilter }),
		collab: createCollabHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, env,
			authorizeBlocks: async (request, pageId, workspaceId, scope) => {
				const context = await pageWriteContext(request, pageId, config, fetchImpl, collabEventAccess(scope, config, fetchImpl));
				requireReadablePage(context.row, context.token.userId, context.level);
				if (!sameId(context.row.workspace_id, workspaceId)) throw pageNotFound();
				requirePageWrite(context, 'update');
			},
			// The page-read path as a single level, for the page-scoped realtime topics.
			// A page outside `workspaceId` (or missing) is 'none', exactly like a page the
			// caller cannot read, so the route's 404 never confirms existence.
			pageLevelFor: async (userId, pageId, workspaceId, scope) => {
				const access = collabEventAccess(scope, config, fetchImpl);
				if (access) {
					// The scope answers for its session's user only; any other user reads unscoped.
					if (!sameId(userId, scope.session.userId)) throw new Error('pageLevelFor: scope belongs to another user');
					const scoped = await access.pageRow(pageId);
					if (!scoped || !sameId(scoped.workspace_id, workspaceId)) return 'none';
					return pageLevelForRow(scoped, scope.session, access.loader);
				}
				const row = await fetchPageRow(pageId, config, fetchImpl);
				if (!row || !sameId(row.workspace_id, workspaceId)) return 'none';
				const authContext = { userId };
				const loader = createPageAccessLoader(authContext, config, fetchImpl);
				return pageLevelForRow(row, authContext, loader);
			},
		}),
		workspaceInvites: createWorkspaceInvitesHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, env }),
		memberAttributes: createMemberAttributesHandler({ config, verifySession: verifyAppSessionToken, fetchImpl }),
		realtimeToken: createRealtimeTokenHandler({
			config,
			verifySession: verifyAppSessionToken,
			fetchImpl,
			// The live-database grant: only a workspace the caller owns or is a member
			// of may mount the dbId the token names.
			mountAccess: (session, dbId) => hasAccessibleMount(session, dbId, config, fetchImpl),
		}),
		account: createAccountHandler({ config, pg, kv, pageAccessFilter, mfaEnv: env, mfaFetch: fetchImpl, mfaNow: options.now, verifySession: verifyAppSessionToken, readRefreshClaims: (identity) => readRefreshClaims(identity, { config, pg, fetchImpl }) }),
	};
	const whiteboard = options.whiteboard ?? createWhiteboardHandler({ config, verifySession: verifyAppSessionToken, fetchImpl, env });
	const patGate = createPatGate({ pg, fetchImpl, memberWorkspaceEntries, kv, now: options.now, rateLimit: options.patRateLimit });
	const server = createServer(async (request, response) => {
		await meter.track(request, response, async () => {
			const refusal = strictOriginRefusal(config, request);
			if (refusal) {
				writeJsonResponse(response, refusal.status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, { ok: false, message: refusal.message });
				return;
			}
			let responseConfig = requestOriginConfig(config, request);
			if (responseConfig.allowedOrigin !== config.allowedOrigin) answerWithOrigin(response, responseConfig.allowedOrigin);
			try {
				await handleBridgeRequest(request, response, { config: responseConfig, kv, pg, fetchImpl, spawnImpl, social, env, patGate, whiteboard });
			} catch (error) {
				if (!response.headersSent) errorJson(response, error, responseConfig);
			}
		});
	});
	// The sandbox relays run in ide-server.mjs (one process per sandbox daemon); the
	// bridge does no WebSocket work (realtime is Kong), so every upgrade is refused.
	server.on('upgrade', (_request, socket) => socket.destroy());
	server.on('close', () => transport?.close());
	let cutoffPoller = null;
	let revocationPoller = null;
	let retractPoller = null;
	const activityConsent = createActivityConsent({ pg, now: options.now });
	const consentGate = { isTracked: activityConsent.isTracked, awaitTracked: activityConsent.awaitTracked };
	const activityEmitter = createActivityEmitter({ pg, env, now: options.now, log: (line) => console.warn(`[osionos-bridge] ${line}`), ...consentGate });
	let activityTimer = null;
	// Routes emit and the health route reads through the config object, which every request copy spreads.
	if (env.OSIONOS_ACTIVITY === '1') Object.assign(config, { activity: activityEmitter, activityStats: () => ({ ...activityEmitter.stats(), consent: activityConsent.stats(), ...activityTimer?.stats() }) });
	server.on('listening', () => {
		activityTimer = startActivityMaintenance({ pg, env });
		cutoffPoller = startSessionCutoffPoller(sessionCutoffs, { fetchImpl, baasUrl: config.baasUrl, serviceKey: config.serviceKey }, options.sessionCutoffPoll);
		revocationPoller = startSessionRevocationPoller(sessionRevocations, { fetchImpl, baasUrl: config.baasUrl, serviceKey: config.serviceKey }, options.sessionRevocationPoll);
		server.sessionRevocationPoller = revocationPoller;
		// `moderationRetract: false` keeps the background reads out of tests that count calls.
		if (options.moderationRetract !== false) retractPoller = startModerationRetractPoller({ config, fetchImpl, env });
	});
	server.on('close', () => { cutoffPoller?.stop(); revocationPoller?.stop(); retractPoller?.stop(); activityTimer?.stop(); unbindRateLimit?.(); if (!options.kv) kv.close(); });
	Object.assign(server, { activityEmitter, sessionCutoffs, sessionRevocations, sessionRecords, kv, kvRequired });
	return server;
}

export function startBridgeServer(config = configFromEnv()) {
	const server = createBridgeServer({ config });
	console.info(mfaBootLine(config));
	// One boot line for the three states an operator has to know.
	console[bridgeBootIsDegraded(server) ? 'warn' : 'info'](bridgeBootLine(server));
	console.info(turnstileBootLine(config));
	const ipWarning = clientIpBootWarning(config);
	if (ipWarning) console.info(ipWarning);
	// No administrator configured: nobody is promoted to is_admin at login, so
	// an account-admin workspace has no admin until the operator sets one.
	if (!config.adminEmails.length) console.warn('[bridge] no account administrators configured (OSIONOS_ADMIN_EMAILS unset)');
	// A handler removes Node's default SIGTERM exit, so the exit is part of this contract.
	if (process.env.OSIONOS_ACTIVITY === '1') {
		process.once('SIGTERM', async () => {
			const { flushed, lost } = await server.activityEmitter.close({ deadlineMs: 2000 });
			console.info(`[osionos-bridge] activity: flushed ${flushed}, lost ${lost}`);
			process.exit(0);
		});
	}
	server.listen(config.port, config.listenHost, () => {
		console.info(`[osionos-bridge] listening on ${config.listenHost}:${config.port}`);
		// Opt-in socket lane: HTTP carries every publish until the canary's echo arrives.
		void runWsCanary(process.env);
	});
	return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	startBridgeServer();
}
