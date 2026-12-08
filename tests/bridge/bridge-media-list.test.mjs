/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-media-list.test.mjs                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// GET /api/media (track H, HC4-HC6, HC8): the caller's own uploads, owner from the
// session only, cursor-paged at most 100, rate-limited like uploads, with the name,
// type and origin the upload recorded. An object nobody indexed (a chat attachment,
// a pre-H2 upload) is listed and labelled, never hidden and never named.

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';

import { createMediaHandler } from '../../scripts/bridge-media.mjs';
import { fakeMediaStorage } from './support/media-storage.mjs';
import { fakeResponse } from './support/route-call.mjs';
import { pngFixture } from './support/image-fixtures.mjs';

const USER_A = '3f6d2a70-5b3f-4c92-8f06-8f4644fd1209';
const USER_B = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';
const USER_C = '5c4b3a29-1807-4f6e-9d5c-4b3a29180706';
const TOKENS = { 'token-a': USER_A, 'token-b': USER_B, 'token-c': USER_C };
const config = { allowedOrigin: 'http://localhost:3001' };

function verifySession(token) {
	if (!TOKENS[token]) throw Object.assign(new Error('App session bearer token is required.'), { status: 401 });
	return { userId: TOKENS[token] };
}

async function call(handler, { method = 'GET', path, token, body, type }) {
	const request = Readable.from(body ? [body] : []);
	request.method = method;
	request.headers = { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(type ? { 'content-type': type } : {}) };
	const response = fakeResponse();
	const handled = await handler(new URL(`http://bridge.test${path}`), request, response);
	return { ...response.captured, handled };
}

describe('GET /api/media', () => {
	const objects = new Map();
	let tick = Date.parse('2026-12-06T10:00:00Z');
	let handler;
	let previousSecret;

	before(() => {
		previousSecret = process.env.MEDIA_URL_SECRET;
		process.env.MEDIA_URL_SECRET = 'media-list-test-secret-long-enough';
		handler = createMediaHandler({ config, verifySession, fetchImpl: fakeMediaStorage(objects, { clock: () => (tick += 1000) }) });
	});
	after(() => {
		if (previousSecret === undefined) delete process.env.MEDIA_URL_SECRET;
		else process.env.MEDIA_URL_SECRET = previousSecret;
	});

	it('refuses a caller without a session (401)', async () => {
		const res = await call(handler, { path: '/api/media' });
		assert.equal(res.status, 401);
	});

	it('records name, type, size and origin with each upload', async () => {
		const png = await call(handler, { method: 'POST', path: '/api/media/uploads?name=photo.png&origin=library', token: 'token-a', type: 'image/png', body: pngFixture({ width: 2, height: 2 }) });
		assert.equal(png.status, 201);
		const pdf = await call(handler, { method: 'POST', path: '/api/media/uploads?name=report.pdf', token: 'token-a', type: 'application/pdf', body: Buffer.from('%PDF-1.4\n%fake\n') });
		assert.equal(pdf.status, 201);
		assert.match(pdf.body.media.sha256, /^[0-9a-f]{64}$/);
		const other = await call(handler, { method: 'POST', path: '/api/media/uploads?name=b.png', token: 'token-b', type: 'image/png', body: pngFixture({ width: 3, height: 3 }) });
		assert.equal(other.status, 201);

		const res = await call(handler, { path: '/api/media', token: 'token-a' });
		assert.equal(res.status, 200);
		const names = res.body.items.map((item) => item.name);
		assert.deepEqual(names, ['report.pdf', 'photo.png'], 'newest first, only the caller\'s');
		const [report, photo] = res.body.items;
		assert.equal(report.mimeType, 'application/pdf');
		assert.equal(report.type, 'file');
		assert.equal(report.origin, 'page');
		assert.equal(photo.origin, 'library');
		assert.equal(photo.type, 'image');
		assert.equal(photo.size, pngFixture({ width: 2, height: 2 }).length);
		// The upload stamps the real clock (bridge-media.mjs), not the storage fake's.
		assert.ok(Math.abs(Date.now() - Date.parse(photo.createdAt)) < 60_000, `${photo.createdAt} is the upload time`);
		assert.equal(photo.url, png.body.media.url);
		assert.equal(res.body.nextCursor, null);
	});

	it('takes the owner from the session only: owner/user/path parameters change nothing', async () => {
		const res = await call(handler, { path: `/api/media?owner=${USER_A}&user=${USER_A}&path=${USER_A}/`, token: 'token-b' });
		assert.equal(res.status, 200);
		assert.deepEqual(res.body.items.map((item) => item.name), ['b.png']);
		assert.ok(res.body.items.every((item) => item.url.includes(`/${USER_B}/`)));
	});

	it('signs every listed link (HC8)', async () => {
		const res = await call(handler, { path: '/api/media', token: 'token-b' });
		const [item] = res.body.items;
		assert.match(item.signedUrl, new RegExp(`^${item.url.replace(/[.?]/g, '\\$&')}\\?exp=\\d+&kid=[0-9a-f]{8}&sig=[0-9a-f]{64}$`));
	});

	it('labels an object no upload indexed and never lists the index itself', async () => {
		objects.set(`${USER_B}/${'c'.repeat(64)}.webm`, { body: Buffer.from('chat-voice'), contentType: 'audio/webm', lastModified: Date.parse('2026-12-01T00:00:00Z') });
		const res = await call(handler, { path: '/api/media', token: 'token-b' });
		const chat = res.body.items.find((item) => item.url.endsWith('.webm'));
		assert.equal(chat.origin, 'unindexed');
		assert.equal(chat.name, `${'c'.repeat(12)}.webm`);
		assert.equal(chat.type, 'video', 'webm reads as video by its extension');
		assert.ok(res.body.items.every((item) => /^[0-9a-f]{64}\./.test(item.url.split('/').pop())));
	});

	it('pages by an opaque cursor and caps a page at 100', async () => {
		const first = await call(handler, { path: '/api/media?limit=1', token: 'token-a' });
		assert.deepEqual(first.body.items.map((item) => item.name), ['report.pdf']);
		assert.equal(typeof first.body.nextCursor, 'string');
		const second = await call(handler, { path: `/api/media?limit=1&cursor=${first.body.nextCursor}`, token: 'token-a' });
		assert.deepEqual(second.body.items.map((item) => item.name), ['photo.png']);
		assert.equal(second.body.nextCursor, null);
		const capped = await call(handler, { path: '/api/media?limit=5000', token: 'token-a' });
		assert.equal(capped.body.limit, 100);
		const bad = await call(handler, { path: '/api/media?cursor=not-a-cursor', token: 'token-a' });
		assert.equal(bad.status, 400);
	});

	it('rate-limits a lister like an uploader, with Retry-After', async () => {
		let res;
		for (let index = 0; index < 6; index += 1) res = await call(handler, { path: '/api/media', token: 'token-c' });
		assert.equal(res.status, 429);
		assert.match(String(res.headers['retry-after']), /^\d+$/);
	});

	it('answers a 429 upload with Retry-After (HC11)', async () => {
		let res;
		for (let index = 0; index < 6; index += 1) {
			res = await call(handler, { method: 'POST', path: '/api/media/uploads?name=x.txt', token: 'token-c', type: 'text/plain', body: Buffer.from(`note ${index}`) });
		}
		assert.equal(res.status, 429);
		assert.match(String(res.headers['retry-after']), /^\d+$/);
	});

	it('leaves the other /api/media routes to the rest of the dispatch', async () => {
		const res = await call(handler, { path: '/api/media/unsplash/search?query=x', token: 'token-a' });
		assert.equal(res.handled, false);
	});
});
