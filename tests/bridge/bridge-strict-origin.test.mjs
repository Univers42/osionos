/**
 * The localhost edition runs the bridge with OSIONOS_BRIDGE_STRICT_ORIGIN=1 on 127.0.0.1
 * (groot ADR 0091, L1/L2): only the desktop origin may call it, a foreign Origin is refused
 * before any handler runs, and a Host other than its loopback port (DNS rebinding) is
 * refused. Unset, every origin the hosted bridge reflected today is still reflected.
 *
 *   node --test tests/bridge/bridge-strict-origin.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { requestOriginConfig, strictOriginRefusal } from '../../scripts/bridge-cors-origin.mjs';
import { configFromEnv } from '../../scripts/bridge-api.mjs';

const request = (headers) => ({ headers });
const hosted = { port: 4000, allowedOrigin: 'https://app.example', strictOrigin: false };
const local = { port: 4000, allowedOrigin: 'app://osionos', strictOrigin: true };

test('hosted default: loopback, tauri and desktop origins are still reflected', () => {
	for (const origin of ['http://localhost:5173', 'http://127.0.0.1:3001', 'tauri://localhost', 'app://osionos']) {
		assert.equal(requestOriginConfig(hosted, request({ origin })).allowedOrigin, origin);
	}
	assert.equal(requestOriginConfig(hosted, request({ origin: 'https://evil.example' })).allowedOrigin, 'https://app.example');
	assert.equal(strictOriginRefusal(hosted, request({ host: 'evil.example', origin: 'https://evil.example' })), null);
});

test('strict: no other origin is ever reflected', () => {
	assert.equal(requestOriginConfig(local, request({ origin: 'http://localhost:5173' })).allowedOrigin, 'app://osionos');
});

test('strict: the desktop origin and origin-less callers on loopback are served', () => {
	assert.equal(strictOriginRefusal(local, request({ host: '127.0.0.1:4000', origin: 'app://osionos' })), null);
	assert.equal(strictOriginRefusal(local, request({ host: 'localhost:4000' })), null);
});

test('strict: another page on the machine is refused with 403', () => {
	for (const origin of ['http://localhost:5173', 'https://evil.example', 'null']) {
		assert.equal(strictOriginRefusal(local, request({ host: '127.0.0.1:4000', origin }))?.status, 403);
	}
});

test('strict: a rebinding Host, another port or no Host is refused with 421', () => {
	for (const host of ['evil.example:4000', '127.0.0.1:4001', '192.168.1.10:4000', undefined]) {
		assert.equal(strictOriginRefusal(local, request({ host, origin: 'app://osionos' }))?.status, 421);
	}
});

test('env: unset keeps 0.0.0.0 and reflection; the edition sets loopback and strict', () => {
	const unset = configFromEnv({});
	assert.equal(unset.listenHost, '0.0.0.0');
	assert.equal(unset.strictOrigin, false);
	const edition = configFromEnv({ OSIONOS_BRIDGE_HOST: '127.0.0.1', OSIONOS_BRIDGE_STRICT_ORIGIN: '1' });
	assert.equal(edition.listenHost, '127.0.0.1');
	assert.equal(edition.strictOrigin, true);
});
