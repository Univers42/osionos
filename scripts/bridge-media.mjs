/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-media.mjs                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/07/12 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/07/12 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Page-media uploads (the /image block "upload from computer" path).
 *
 * POST /api/media/uploads?name=&type=  — app-session authed; body = raw file
 *   bytes; stored content-addressed (sha256) in the private storage bucket
 *   under the uploader's prefix; dedup is free (same bytes → same key).
 * GET  /api/media/uploads/:ownerId/:key — capability URL so a plain <img src>
 *   renders it anywhere (editor, read-only previews, shared pages): no
 *   session, secrecy = the unguessable 64-hex sha in the key.
 *   It also opens with a signature (?exp&kid&sig, bridge-media-sign.mjs) or the
 *   owner's own Bearer session; MEDIA_URL_ENFORCE=true refuses the bare form.
 * GET  /api/media?limit=&cursor= — the caller's own uploads (bridge-media-index.mjs).
 * DELETE /api/media/:key — the caller's own object only (bridge-media-delete.mjs).
 * POST /api/media/uploads/sign {paths, pageId?} — app-session authed, rate-limited; signs the
 *   caller's own paths, and a path in the content or cover of a page the caller can read when
 *   its owner is the page's owner or a member of the page's workspace (osionos#233 D233-12).
 *
 * Caveat: until MEDIA_URL_ENFORCE is on, a bare URL is still a capability: anyone
 * holding it reads the file (#235). The bare-read log says when it is safe to turn on.
 */

import { createHash } from 'node:crypto';

import { bearerToken, httpError, readJsonBody, safeText, sendJson } from './bridge-social-core.mjs';
import { createBareReadLog, mediaKeysFromEnv, signMediaPath, verifyMediaSignature } from './bridge-media-sign.mjs';
import { readRawBody } from './bridge-chat-media.mjs';
import {
	ensureChatBucket,
	extFromMime,
	servedObjectHeaders,
	storageGet,
	storageObjectKey,
	storagePut,
	typeFromMime,
} from './bridge-storage-core.mjs';
import { takeToken } from './bridge-ratelimit.mjs';
import { pageMediaOwners } from './bridge-media-owners.mjs';
import { createMediaIndex, listMedia, uploadOrigin } from './bridge-media-index.mjs';
import { deleteMedia } from './bridge-media-delete.mjs';

const SERVE_RE = /^\/api\/media\/uploads\/([0-9a-f-]{36})\/([0-9a-f]{64}\.[a-z0-9]{1,8})$/i;
const DELETE_RE = /^\/api\/media\/([0-9a-f]{64}\.[a-z0-9]{1,8})$/i;
const MAX_SIGN_PATHS = 200;
// D233-10: a 30-page gallery of teammates' covers costs at most 31 calls (one own, one per page,
// D233-2), so a burst of 120 opens four such views at once and 2/s refills one view every 15 s.
// Caveat: sized from that count, not from traffic. A home page with more than ~120 teammates'
// cards in one burst gets a 429 for the rest; their images render bare while enforce is off.
const SIGN_RATE = { capacity: 120, refillPerSec: 2 };

/**
 * Who is reading: a valid signature, the owner's session, or nobody named (bare, or 'invalid-sig'
 * when a bad signature came with it). With enforce off a bad signature (a rollback, a key rotation)
 * proves nothing either way, so it reads exactly like no signature (ruling 7 RG6): a 403 there
 * guarded nothing the bare URL did not already open, and broke every signed link.
 */
function readerOf(deps, url, request, ownerId, requestConfig) {
	const hasSig = url.searchParams.has('sig');
	if (hasSig && verifyMediaSignature(deps.keys, url.pathname, url.searchParams)) return 'signed';
	if (hasSig && deps.enforce) throw httpError('This media link has expired or is not valid.', 403);
	const header = String(request.headers.authorization ?? '');
	const token = /^bearer\s+/i.test(header) ? header.replace(/^bearer\s+/i, '').trim() : '';
	if (token) {
		try {
			if (deps.verifySession(token, requestConfig).userId === ownerId) return 'session';
		} catch {
			// An invalid token reads like no token: the bare rule below decides.
		}
	}
	if (deps.enforce) throw httpError('This media needs a signed link or its owner\'s session.', 403);
	return hasSig ? 'invalid-sig' : 'bare';
}

/**
 * The media of `page` (its content and cover), as one string to search. A path is signed for a
 * reader of the page when it appears there: a teammate opening a shared page sees the owner's
 * images without being their owner.
 *
 * Caveat: the stored row, not the live collab state. An image a teammate inserted seconds ago and
 * whose save has not landed yet is not in the row, so its link is not signed until the save lands.
 */
function mediaOfPage(row) {
	return JSON.stringify([row?.content ?? null, row?.cover ?? null]);
}

/** The page `pageId` as the caller may read it, or null (unreadable, missing, or no reader wired). */
async function readableRow(deps, request, pageId, config) {
	if (!deps.readPage || typeof pageId !== 'string' || pageId === '') return null;
	try {
		return await deps.readPage(request, pageId, config);
	} catch {
		return null;
	}
}

/** The workspace `workspaceId` as a member sees it (its backgrounds as content), or null. */
async function readableWorkspace(deps, session, workspaceId, config) {
	if (!deps.readWorkspace || typeof workspaceId !== 'string' || workspaceId === '') return null;
	try {
		return await deps.readWorkspace(session.userId, workspaceId, config);
	} catch {
		return null;
	}
}

/** The uploads path and its owner (lower-case) that `input` names, or null. */
function uploadOf(input) {
	try {
		const pathname = new URL(input, 'https://media.invalid').pathname;
		const match = SERVE_RE.exec(pathname);
		return match ? { pathname, owner: match[1].toLowerCase() } : null;
	} catch {
		return null;
	}
}

/**
 * The foreign owners whose paths may be signed: in the page's content or cover AND bound to the
 * page by pageMediaOwners (D233-12, the planted-path bypass). One membership read per request.
 */
async function pageOwnersFor(deps, row, uploads, me, config) {
	if (!row) return new Set();
	const pageMedia = mediaOfPage(row);
	const inPage = uploads.filter((upload) => upload.owner !== me && pageMedia.includes(upload.pathname));
	const foreign = [...new Set(inPage.map((upload) => upload.owner))];
	if (foreign.length === 0) return new Set();
	const owners = await pageMediaOwners(row, foreign, config, deps.fetchImpl);
	return new Set(inPage.filter((upload) => owners.has(upload.owner)).map((upload) => upload.pathname));
}

/**
 * The caller's own media paths and those of a page they can read, signed; any other is left out.
 * `now` is the bridge's clock, so a client with a skewed clock still knows how long a link lives
 * (D233-4).
 */
async function signPaths(deps, session, request, response, config) {
	if (deps.keys.length === 0) throw httpError('Signed media links are not configured on this bridge.', 503);
	await takeToken(`media-sign:${session.userId}`, SIGN_RATE);
	const body = await readJsonBody(request);
	const paths = Array.isArray(body?.paths) ? body.paths.filter((value) => typeof value === 'string') : [];
	if (paths.length > MAX_SIGN_PATHS) throw httpError(`At most ${MAX_SIGN_PATHS} paths per request.`, 413);
	const me = String(session.userId).toLowerCase();
	const uploads = paths.map((input) => ({ input, ...uploadOf(input) })).filter((upload) => upload.pathname);
	const row = body?.workspaceId === undefined
		? await readableRow(deps, request, body?.pageId, config)
		: await readableWorkspace(deps, session, body.workspaceId, config);
	const inPage = await pageOwnersFor(deps, row, uploads, me, config);
	const now = Math.floor(Date.now() / 1000);
	const signed = {};
	for (const upload of uploads) {
		if (upload.owner === me || inPage.has(upload.pathname)) signed[upload.input] = signMediaPath(deps.keys, upload.pathname, now);
	}
	return sendJson(response, 200, { ok: true, signed, now }, config);
}

async function upload(deps, session, url, request, response, config) {
	await takeToken(`media-upload:${session.userId}`, { capacity: 5, refillPerSec: 0.5 });
	const buf = await readRawBody(request);
	if (buf.length === 0) throw httpError('Upload body is empty.', 422);
	const contentType = safeText(request.headers['content-type'], 160) || 'application/octet-stream';
	const sha256 = createHash('sha256').update(buf).digest('hex');
	const objectKey = storageObjectKey(sha256, extFromMime(contentType));
	await ensureChatBucket(session.userId, deps.fetchImpl, deps.env);
	await storagePut(session.userId, objectKey, contentType, buf, deps.fetchImpl, deps.env);
	const name = safeText(url.searchParams.get('name'), 200) || objectKey;
	const createdAt = new Date().toISOString();
	await deps.record(session.userId, objectKey, { name, mimeType: contentType, size: buf.length, origin: uploadOrigin(url), createdAt });
	return sendJson(response, 201, {
		ok: true,
		media: {
			url: `/api/media/uploads/${session.userId}/${objectKey}`,
			type: typeFromMime(contentType),
			name,
			mimeType: contentType,
			size: buf.length,
			sha256,
		},
	}, config);
}

async function serveObject(deps, ownerId, key, request, response, config) {
	const sha256 = key.split('.')[0];
	if (safeText(request.headers['if-none-match'], 80).replace(/"/g, '') === sha256) {
		response.writeHead(304, { etag: `"${sha256}"`, 'cache-control': 'private, max-age=86400' });
		response.end();
		return true;
	}
	const object = await storageGet(ownerId, key, deps.fetchImpl, deps.env);
	if (object.status !== 200 || !object.buffer) {
		throw httpError('Stored media is unavailable.', object.status === 404 ? 404 : 502);
	}
	response.writeHead(200, {
		...servedObjectHeaders(object.contentType),
		'content-length': String(object.buffer.length),
		'cache-control': 'private, max-age=86400',
		etag: `"${sha256}"`,
		'access-control-allow-origin': config.allowedOrigin,
		vary: 'Origin',
	});
	response.end(object.buffer);
	return true;
}

export function createMediaHandler({ config, verifySession, fetchImpl = fetch, readPage = null, readWorkspace = null, reads = null }) {
	const env = process.env;
	const keys = mediaKeysFromEnv(env);
	const enforce = env.MEDIA_URL_ENFORCE === 'true';
	if (enforce && keys.length === 0) throw new Error('MEDIA_URL_ENFORCE=true needs MEDIA_URL_SECRET: without it no media link could be opened.');
	const deps = { fetchImpl, env, keys, enforce, verifySession, readPage, readWorkspace, reads: reads ?? createBareReadLog() };
	Object.assign(deps, createMediaIndex(deps));
	return async function handleMediaRoute(url, request, response, requestConfig = config) {
		const pathname = url.pathname;
		// Only /api/media itself and the uploads subtree are ours. Claiming all of
		// /api/media/ answered 404 for /api/media/unsplash/search, which bridge-api.mjs
		// serves later in the dispatch order, so the cover photo search was unreachable.
		if (pathname !== '/api/media' && pathname !== '/api/media/uploads' && !pathname.startsWith('/api/media/uploads/') && !DELETE_RE.test(pathname)) return false;
		const method = (request.method || 'GET').toUpperCase();
		try {
			if (pathname === '/api/media' && method === 'GET') {
				const session = verifySession(bearerToken(request), requestConfig);
				return await listMedia(deps, session, url, response, requestConfig);
			}
			const serve = SERVE_RE.exec(pathname);
			if (serve && method === 'GET') {
				deps.reads.count(readerOf(deps, url, request, serve[1], requestConfig));
				return await serveObject(deps, serve[1], serve[2], request, response, requestConfig);
			}
			const removal = DELETE_RE.exec(pathname);
			if (removal && method === 'DELETE') {
				const session = verifySession(bearerToken(request), requestConfig);
				return await deleteMedia(deps, session, removal[1].toLowerCase(), response, requestConfig);
			}
			if (pathname === '/api/media/uploads/sign' && method === 'POST') {
				const session = verifySession(bearerToken(request), requestConfig);
				return await signPaths(deps, session, request, response, requestConfig);
			}
			if (pathname === '/api/media/uploads' && method === 'POST') {
				const session = verifySession(bearerToken(request), requestConfig);
				return await upload(deps, session, url, request, response, requestConfig);
			}
			return sendJson(response, 404, { ok: false, message: 'Media route not found.' }, requestConfig);
		} catch (error) {
			return sendJson(
				response,
				error?.status ?? 500,
				{ ok: false, message: error instanceof Error ? error.message : 'Media request failed.' },
				requestConfig,
				error?.retryAfterSec ? { 'retry-after': String(error.retryAfterSec) } : {},
			);
		}
	};
}
