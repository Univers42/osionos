// DELETE /api/media/:key: owner from the session only (another owner's key is a 404), no session
// is a 401, a key a page uses as its cover is a 409 and stays stored, a delete is rate-limited,
// and a delete drops the object and its index row.

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';

import { createMediaHandler } from '../../scripts/bridge-media.mjs';
import { fakeMediaStorage } from './support/media-storage.mjs';
import { fakeResponse } from './support/route-call.mjs';
import { pngFixture } from './support/image-fixtures.mjs';

const USER_A = '3f6d2a70-5b3f-4c92-8f06-8f4644fd1209';
const USER_B = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';
const TOKENS = { 'token-a': USER_A, 'token-b': USER_B };
const config = { allowedOrigin: 'http://localhost:3001', baasUrl: 'http://baas.test', serviceKey: 'service-key' };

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

describe('DELETE /api/media/:key', () => {
	const objects = new Map();
	const coverKeys = new Set();
	let pageReadFails = false;
	let handler;
	let previousSecret;
	const keyOf = (uploaded) => uploaded.body.media.url.split('/').pop();
	const upload = (token, name, width) => call(handler, { method: 'POST', path: `/api/media/uploads?name=${name}`, token, type: 'image/png', body: pngFixture({ width, height: width }) });

	before(() => {
		previousSecret = process.env.MEDIA_URL_SECRET;
		process.env.MEDIA_URL_SECRET = 'media-delete-test-secret-long-enough';
		const storage = fakeMediaStorage(objects);
		const fetchImpl = async (input, init) => {
			const url = new URL(String(input));
			if (!url.pathname.startsWith('/rest/v1/osionos_pages')) return storage(input, init);
			if (pageReadFails) return new Response('boom', { status: 500 });
			const pattern = url.searchParams.get('cover') ?? '';
			const needle = pattern.replace(/^like\.\*|\*$/g, '');
			return new Response(JSON.stringify([...coverKeys].some((key) => key === needle) ? [{ id: 'p1' }] : []), { status: 200 });
		};
		handler = createMediaHandler({ config, verifySession, fetchImpl });
	});
	after(() => {
		if (previousSecret === undefined) delete process.env.MEDIA_URL_SECRET;
		else process.env.MEDIA_URL_SECRET = previousSecret;
	});

	it('refuses a caller without a session (401) and keeps the object', async () => {
		const up = await upload('token-a', 'keep.png', 2);
		const res = await call(handler, { method: 'DELETE', path: `/api/media/${keyOf(up)}` });
		assert.equal(res.status, 401);
		assert.ok(objects.has(`${USER_A}/${keyOf(up)}`));
	});

	it('answers 404 for another owner\'s key and leaves it stored', async () => {
		const up = await upload('token-a', 'mine.png', 3);
		const res = await call(handler, { method: 'DELETE', path: `/api/media/${keyOf(up)}`, token: 'token-b' });
		assert.equal(res.status, 404);
		assert.ok(objects.has(`${USER_A}/${keyOf(up)}`));
	});

	it('deletes the owner\'s object and its index row', async () => {
		const up = await upload('token-a', 'gone.png', 4);
		const res = await call(handler, { method: 'DELETE', path: `/api/media/${keyOf(up)}`, token: 'token-a' });
		assert.equal(res.status, 200);
		assert.equal(objects.has(`${USER_A}/${keyOf(up)}`), false);
		const listed = await call(handler, { path: '/api/media?limit=100', token: 'token-a' });
		assert.ok(!listed.body.items.some((item) => item.url.endsWith(keyOf(up))));
		const index = JSON.parse(objects.get(`${USER_A}/media-index.json`).body.toString());
		assert.equal(index.items[keyOf(up)], undefined);
		const again = await call(handler, { method: 'DELETE', path: `/api/media/${keyOf(up)}`, token: 'token-a' });
		assert.equal(again.status, 404);
	});

	it('refuses a page cover with 409 and a message, and keeps the object', async () => {
		const up = await upload('token-b', 'cover.png', 5);
		coverKeys.add(keyOf(up));
		const res = await call(handler, { method: 'DELETE', path: `/api/media/${keyOf(up)}`, token: 'token-b' });
		assert.equal(res.status, 409);
		assert.match(res.body.message, /cover/i);
		assert.ok(objects.has(`${USER_B}/${keyOf(up)}`));
		coverKeys.clear();
	});

	it('does not delete when the cover check cannot be read', async () => {
		const up = await upload('token-b', 'unknown.png', 6);
		pageReadFails = true;
		const res = await call(handler, { method: 'DELETE', path: `/api/media/${keyOf(up)}`, token: 'token-b' });
		pageReadFails = false;
		assert.equal(res.status, 502);
		assert.ok(objects.has(`${USER_B}/${keyOf(up)}`));
	});

	it('rate-limits deletes with Retry-After', async () => {
		const missing = `/api/media/${'a'.repeat(64)}.png`;
		let res;
		for (let i = 0; i < 12; i += 1) res = await call(handler, { method: 'DELETE', path: missing, token: 'token-a' });
		assert.equal(res.status, 429);
		assert.ok(res.headers['retry-after']);
	});
});
