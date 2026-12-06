/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-media-index.mjs                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The media library's server half (track H, HC4-HC6). GET /api/media lists the caller's
 * uploads from the storage router itself, so an object is never missing from the list;
 * the name, type and origin an upload was given live in one owner-scoped JSON object
 * (`media-index.json`) beside the files, so no schema migration was needed.
 *
 * An object the index does not name — a chat attachment, a space file, an upload from
 * before H2 — is listed with origin `unindexed` and a name cut from its sha (HC6: labelled,
 * not hidden).
 *
 * Caveat: the index is read-modify-write. Writes for one owner are chained inside this
 * process, but two bridge replicas uploading for the same owner at the same instant can
 * drop one entry; that file then lists as `unindexed` with a sha name, never disappears.
 * Caveat: an unindexed object's type is read from its extension, so a `.webm` voice note
 * lists as video.
 */

import { signMediaPath } from './bridge-media-sign.mjs';
import { safeText, sendJson, httpError } from './bridge-social-core.mjs';
import { EXT_BY_MIME, storageGet, storageList, storagePut, typeFromMime } from './bridge-storage-core.mjs';
import { takeToken } from './bridge-ratelimit.mjs';

export const MEDIA_INDEX_KEY = 'media-index.json';
export const MEDIA_ORIGINS = new Set(['library', 'page', 'cover']);
export const LIST_RATE = { capacity: 5, refillPerSec: 0.5 };
const MAX_PAGE = 100;
const DEFAULT_PAGE = 50;
// Caveat: an owner past this many named uploads loses the oldest names (they list as
// unindexed); it bounds the index object at roughly 2 MB.
const MAX_INDEX_ENTRIES = 10_000;
const OBJECT_KEY = /^[0-9a-f]{64}\.[a-z0-9]{1,8}$/;
const MIME_BY_EXT = Object.fromEntries(Object.entries(EXT_BY_MIME).reverse().map(([mime, ext]) => [ext, mime]));

async function readIndex(ownerId, deps) {
	const object = await storageGet(ownerId, MEDIA_INDEX_KEY, deps.fetchImpl, deps.env).catch(() => null);
	if (object?.status !== 200 || !object.buffer) return {};
	try {
		const parsed = JSON.parse(object.buffer.toString('utf8'));
		return parsed && typeof parsed.items === 'object' && parsed.items !== null ? parsed.items : {};
	} catch {
		return {};
	}
}

function trimmed(items) {
	const entries = Object.entries(items);
	if (entries.length <= MAX_INDEX_ENTRIES) return items;
	entries.sort((left, right) => String(right[1].createdAt).localeCompare(String(left[1].createdAt)));
	return Object.fromEntries(entries.slice(0, MAX_INDEX_ENTRIES));
}

/** Edits the owner's index; one write chain per owner in this process. `record` adds, `forget` drops. */
export function createMediaIndex(deps) {
	const chains = new Map();
	function edit(ownerId, change) {
		const previous = chains.get(ownerId) ?? Promise.resolve();
		const next = previous.then(async () => {
			const items = await readIndex(ownerId, deps);
			change(items);
			const body = Buffer.from(JSON.stringify({ v: 1, items: trimmed(items) }));
			await storagePut(ownerId, MEDIA_INDEX_KEY, 'application/json', body, deps.fetchImpl, deps.env);
		}).catch((error) => {
			// The file is stored (or gone); only its name is stale, and it still lists (as unindexed).
			console.warn(`[osionos-bridge] media index write skipped: ${error instanceof Error ? error.message : 'failed'}`);
		});
		chains.set(ownerId, next);
		next.finally(() => { if (chains.get(ownerId) === next) chains.delete(ownerId); });
		return next;
	}
	return {
		record: (ownerId, key, entry) => edit(ownerId, (items) => {
			items[key] = { ...entry, createdAt: items[key]?.createdAt ?? entry.createdAt };
		}),
		forget: (ownerId, key) => edit(ownerId, (items) => { delete items[key]; }),
	};
}

/** The origin an upload declares, or `page` (the editor's upload, the historical caller). */
export function uploadOrigin(url) {
	const origin = safeText(url.searchParams.get('origin'), 16);
	return MEDIA_ORIGINS.has(origin) ? origin : 'page';
}

function itemOf(ownerId, object, named, keys, nowSec) {
	const ext = object.key.split('.')[1];
	const mimeType = named?.mimeType ?? MIME_BY_EXT[ext] ?? 'application/octet-stream';
	const url = `/api/media/uploads/${ownerId}/${object.key}`;
	return {
		url,
		signedUrl: signMediaPath(keys, url, nowSec),
		name: named?.name ?? `${object.key.slice(0, 12)}.${ext}`,
		mimeType,
		type: typeFromMime(mimeType),
		size: Number(object.size) || 0,
		createdAt: named?.createdAt ?? object.lastModified ?? null,
		origin: named?.origin ?? 'unindexed',
	};
}

const encodeCursor = (item) => Buffer.from(JSON.stringify([item.createdAt, item.url])).toString('base64url');

function decodeCursor(raw) {
	if (!raw) return null;
	try {
		const [createdAt, url] = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
		if (typeof url === 'string' && (createdAt === null || typeof createdAt === 'string')) return { createdAt, url };
	} catch {
		// Falls through to the refusal below.
	}
	throw httpError('The paging cursor is invalid.', 400);
}

/** Newest first; the url breaks ties so the order (and so the cursor) is total. */
function newestFirst(left, right) {
	return String(right.createdAt ?? '').localeCompare(String(left.createdAt ?? '')) || left.url.localeCompare(right.url);
}

function pageSize(url) {
	const asked = Number.parseInt(url.searchParams.get('limit') ?? '', 10);
	return Number.isFinite(asked) && asked > 0 ? Math.min(asked, MAX_PAGE) : DEFAULT_PAGE;
}

/** GET /api/media?limit=&cursor= — the session's owner only; no parameter names another. */
export async function listMedia(deps, session, url, response, config) {
	await takeToken(`media-list:${session.userId}`, LIST_RATE);
	const limit = pageSize(url);
	const cursor = decodeCursor(url.searchParams.get('cursor'));
	const [objects, index] = await Promise.all([
		storageList(session.userId, '', deps.fetchImpl, deps.env),
		readIndex(session.userId, deps),
	]);
	const nowSec = Math.floor(Date.now() / 1000);
	const items = objects
		.filter((object) => OBJECT_KEY.test(String(object?.key)))
		.map((object) => itemOf(session.userId, object, index[object.key], deps.keys, nowSec))
		.sort(newestFirst);
	const start = cursor ? items.findIndex((item) => newestFirst(item, cursor) > 0) : 0;
	const page = start < 0 ? [] : items.slice(start, start + limit);
	const more = start >= 0 && start + limit < items.length;
	return sendJson(response, 200, { ok: true, items: page, limit, nextCursor: more ? encodeCursor(page.at(-1)) : null }, config);
}
