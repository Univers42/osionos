/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-storage-core.mjs                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Grobase storage-router client for the osionos messenger media plane.
 *
 * The bridge proxies the raw bytes — browser-direct upload is impossible
 * (S3_PUBLIC_ENDPOINT is empty, no presign). The router reads the owner from
 * `x-user-id` (compat mode). Reached through Kong — the default, and the only
 * path from a host linked to grobase — that header is cleared, so each call also
 * carries a one-minute token for the owner, which Kong verifies and turns back
 * into `x-user-id`. The router AUTO-PREFIXES the object key with `{ownerId}/`,
 * so callers pass key=`{sha256}.{ext}` and the stored key becomes
 * `{ownerId}/{sha256}.{ext}` — same owner + same content = same object
 * (idempotent overwrite → content dedup).
 *
 * Node built-ins only. Best-effort with clear errors (httpError 502/timeout).
 */

import { httpError } from './bridge-social-core.mjs';
import { signRealtimeJwt } from './bridge-realtime-socket.mjs';
import { INLINE_TYPES, PAGE_TYPES, assertBytesMatch, baseMime } from './bridge-mime.mjs';

const STORAGE_TIMEOUT_MS = 15_000;
const BUCKET = 'chat';

export const EXT_BY_MIME = {
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/webp': 'webp',
	'image/gif': 'gif',
	'image/svg+xml': 'svg',
	'image/avif': 'avif',
	'video/mp4': 'mp4',
	'video/webm': 'webm',
	'video/quicktime': 'mov',
	'audio/webm': 'webm',
	'audio/ogg': 'ogg',
	'audio/mpeg': 'mp3',
	'audio/mp4': 'm4a',
	'audio/wav': 'wav',
	'application/pdf': 'pdf',
	'text/plain': 'txt',
};

export function storageBase(env = process.env) {
	const kong = `${String(env.OSIONOS_BAAS_URL ?? env.PUBLIC_BAAS_URL ?? 'http://localhost:8000').replace(/\/$/, '')}/storage/v1`;
	return (env.STORAGE_ROUTER_URL ?? kong).replace(/\/$/, '');
}

const STORAGE_TOKEN_TTL_SECONDS = 60;

/**
 * Who a storage call acts for. `x-user-id` serves a router reached directly;
 * Kong clears it and rebuilds it from the bearer token. Without JWT_SECRET no
 * token is sent: a direct router still works and Kong refuses, never a forgery.
 */
export function storageHeaders(ownerId, env = process.env, extra = {}) {
	const headers = { 'x-user-id': ownerId, ...extra };
	const apiKey = env.KONG_PUBLIC_API_KEY ?? env.ANON_KEY;
	if (apiKey) headers.apikey = apiKey;
	if (env.JWT_SECRET) {
		const iat = Math.floor(Date.now() / 1000);
		const claims = { iss: 'supabase', aud: 'authenticated', role: 'authenticated', sub: ownerId, iat, exp: iat + STORAGE_TOKEN_TTL_SECONDS };
		headers.authorization = `Bearer ${signRealtimeJwt(claims, env.JWT_SECRET)}`;
	}
	return headers;
}

/**
 * The headers every stored object is served with. The policy is the one GitHub
 * puts on raw user content: no script, no fetch, an opaque origin; inline styles
 * only, for SVG.
 */
export function servedObjectHeaders(contentType) {
	const mime = baseMime(contentType);
	const inline = INLINE_TYPES.has(mime);
	return {
		'content-type': inline ? mime : 'application/octet-stream',
		...(inline ? {} : { 'content-disposition': 'attachment' }),
		'x-content-type-options': 'nosniff',
		'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
	};
}

/** Pick a safe lowercase extension from a content type (fallback 'bin'). */
export function extFromMime(contentType) {
	const mime = baseMime(contentType);
	if (EXT_BY_MIME[mime]) return EXT_BY_MIME[mime];
	const tail = mime.split('/')[1] ?? '';
	const safe = tail.replace(/[^a-z0-9]/g, '');
	return safe.slice(0, 8) || 'bin';
}

/** Coarse media type bucket from a content type (image|video|audio|file). */
export function typeFromMime(contentType) {
	const mime = baseMime(contentType);
	if (mime.startsWith('image/')) return 'image';
	if (mime.startsWith('video/')) return 'video';
	if (mime.startsWith('audio/')) return 'audio';
	return 'file';
}

/** Object key under the bucket — the router prefixes `{ownerId}/` itself. */
export function storageObjectKey(sha256, ext) {
	return `${sha256}.${ext}`;
}

/** Ensure a bucket exists (idempotent — 'created:false' is OK). */
export async function ensureBucket(ownerId, bucket, fetchImpl = fetch, env = process.env) {
	try {
		await fetchImpl(`${storageBase(env)}/bucket/${bucket}`, {
			method: 'POST',
			headers: storageHeaders(ownerId, env, { 'content-type': 'application/json' }),
			body: JSON.stringify({ public: false }),
			signal: AbortSignal.timeout(STORAGE_TIMEOUT_MS),
		});
	} catch (error) {
		console.warn(`[osionos-bridge] storage bucket ensure skipped: ${error instanceof Error ? error.message : 'unreachable'}`);
	}
}

/** Ensure the private 'chat' bucket exists (idempotent — 'created:false' is OK). */
export function ensureChatBucket(ownerId, fetchImpl = fetch, env = process.env) {
	return ensureBucket(ownerId, BUCKET, fetchImpl, env);
}

/**
 * PUT raw bytes under a bucket as the owner. Returns the router JSON. Every
 * writer (page media, chat, collab seeds, avatars) comes through here, so the
 * type of the bytes is checked here, before a byte is sent: a page type and an
 * inline type whose bytes do not match it are both refused.
 */
export async function storagePut(ownerId, key, contentType, bodyBuffer, fetchImpl = fetch, env = process.env, bucket = BUCKET) {
	if (PAGE_TYPES.has(baseMime(contentType))) throw httpError('This file type cannot be uploaded.', 415);
	assertBytesMatch(contentType, bodyBuffer);
	const response = await fetchImpl(`${storageBase(env)}/object/${bucket}/${encodeURIComponent(key)}`, {
		method: 'PUT',
		headers: storageHeaders(ownerId, env, { 'content-type': contentType || 'application/octet-stream' }),
		body: bodyBuffer,
		signal: AbortSignal.timeout(STORAGE_TIMEOUT_MS),
	}).catch((error) => {
		throw httpError(`Storage upload failed: ${error instanceof Error ? error.message : 'unreachable'}`, 502);
	});
	const text = await response.text().catch(() => '');
	if (!response.ok) throw httpError(`Storage upload rejected (${response.status}): ${text.slice(0, 160)}`, 502);
	try {
		return JSON.parse(text);
	} catch {
		return { bucket, key };
	}
}

/** GET bytes for an object as the owner. Returns {status, buffer, contentType}. */
export async function storageGet(ownerId, key, fetchImpl = fetch, env = process.env, bucket = BUCKET) {
	const response = await fetchImpl(`${storageBase(env)}/object/${bucket}/${encodeURIComponent(key)}`, {
		method: 'GET',
		headers: storageHeaders(ownerId, env),
		signal: AbortSignal.timeout(STORAGE_TIMEOUT_MS),
	}).catch((error) => {
		throw httpError(`Storage fetch failed: ${error instanceof Error ? error.message : 'unreachable'}`, 502);
	});
	if (!response.ok) {
		return { status: response.status === 404 ? 404 : 502, buffer: null, contentType: null };
	}
	const arrayBuffer = await response.arrayBuffer();
	return {
		status: 200,
		buffer: Buffer.from(arrayBuffer),
		contentType: response.headers.get('content-type') || 'application/octet-stream',
	};
}

/**
 * The caller's objects under `bucket` (owner prefix stripped by the router):
 * [{key, size, lastModified}]. A router that cannot list answers 502.
 * Caveat: the router asks S3 for one page of 1,000 keys and has no continuation,
 * so an owner past 1,000 objects in a bucket sees an arbitrary 1,000 of them.
 */
export async function storageList(ownerId, prefix = '', fetchImpl = fetch, env = process.env, bucket = BUCKET) {
	const query = prefix ? `?prefix=${encodeURIComponent(prefix)}` : '';
	const response = await fetchImpl(`${storageBase(env)}/list/${bucket}${query}`, {
		method: 'GET',
		headers: storageHeaders(ownerId, env),
		signal: AbortSignal.timeout(STORAGE_TIMEOUT_MS),
	}).catch((error) => {
		throw httpError(`Storage list failed: ${error instanceof Error ? error.message : 'unreachable'}`, 502);
	});
	if (!response.ok) throw httpError(`Storage list rejected (${response.status}).`, 502);
	const body = await response.json().catch(() => null);
	return Array.isArray(body?.objects) ? body.objects : [];
}

/**
 * DELETE an object as the owner. An object that is already gone is not an
 * error: the caller wanted it gone, and it is.
 */
export async function storageDelete(ownerId, key, fetchImpl = fetch, env = process.env, bucket = BUCKET) {
	const response = await fetchImpl(`${storageBase(env)}/object/${bucket}/${encodeURIComponent(key)}`, {
		method: 'DELETE',
		headers: storageHeaders(ownerId, env),
		signal: AbortSignal.timeout(STORAGE_TIMEOUT_MS),
	}).catch((error) => {
		throw httpError(`Storage delete failed: ${error instanceof Error ? error.message : 'unreachable'}`, 502);
	});
	if (!response.ok && response.status !== 404) {
		throw httpError(`Storage delete rejected (${response.status}).`, 502);
	}
	return true;
}
