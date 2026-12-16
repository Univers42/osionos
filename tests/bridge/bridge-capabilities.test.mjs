/**
 * GET /api/capabilities: the optional features this bridge serves, as one 200 (#293). The app
 * read "off" from each feature's own 404 (GET /api/recs/for-you on Home, GET
 * /api/account/published-pages in Settings), and Chrome logs every 404 as a console error.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { verifyAppSessionToken } from '../../scripts/bridge-api.mjs';
import { createCapabilitiesHandler } from '../../scripts/bridge-capabilities.mjs';
import { accountConfig, send, sessionToken, startBridgeWorld } from './support/account-world.mjs';
import { callRoute } from './support/route-call.mjs';

const PATH = '/api/capabilities';

function build(env = {}) {
	const config = accountConfig();
	const handler = createCapabilitiesHandler({ config, verifySession: verifyAppSessionToken, env });
	return {
		handler,
		get: (headers = { authorization: `Bearer ${sessionToken(config)}` }) => callRoute(handler, { method: 'GET', path: PATH, headers }),
	};
}

describe('GET /api/capabilities', () => {
	it('C1 answers 200 with each feature off when its flag is unset', async () => {
		const result = await build().get();
		assert.equal(result.status, 200);
		assert.deepEqual(result.body, { capabilities: { recs: false, publish: false, mediaSign: false, h6Attach: false, appApprovals: false } });
	});

	it('C2 reports a feature on only for the exact value its own route checks', async () => {
		assert.deepEqual((await build({ OSIONOS_RECS_FOR_YOU: '1', OSIONOS_PUBLISH_ENABLED: '1' }).get()).body, { capabilities: { recs: true, publish: true, mediaSign: false, h6Attach: false, appApprovals: false } });
		for (const value of ['true', '0', 'yes']) {
			assert.deepEqual((await build({ OSIONOS_RECS_FOR_YOU: value, OSIONOS_PUBLISH_ENABLED: value }).get()).body.capabilities, { recs: false, publish: false, mediaSign: false, h6Attach: false, appApprovals: false }, value);
		}
	});

	it('C6 reports mediaSign only when the bridge holds a media key (osionos#233 N1)', async () => {
		assert.equal((await build({ MEDIA_URL_SECRET: 'media-url-secret-for-tests-0123456789' }).get()).body.capabilities.mediaSign, true);
		assert.equal((await build({ MEDIA_URL_SECRET: '   ' }).get()).body.capabilities.mediaSign, false);
	});

	it('reports appApprovals only for OSIONOS_APP_APPROVALS=1, the value its routes check (apps-os AO47)', async () => {
		assert.equal((await build({ OSIONOS_APP_APPROVALS: '1' }).get()).body.capabilities.appApprovals, true);
		for (const value of ['true', '0', '']) assert.equal((await build({ OSIONOS_APP_APPROVALS: value }).get()).body.capabilities.appApprovals, false, value);
	});

	it('C7 reports h6Attach only for OSIONOS_H6_ATTACH=1, the value its routes check (ADR 0089 RM23)', async () => {
		assert.equal((await build({ OSIONOS_H6_ATTACH: '1' }).get()).body.capabilities.h6Attach, true);
		for (const value of ['true', '0', '']) assert.equal((await build({ OSIONOS_H6_ATTACH: value }).get()).body.capabilities.h6Attach, false, value);
	});

	it('C3 needs a session: a caller without one cannot tell an off feature from a missing route', async () => {
		const result = await build({ OSIONOS_RECS_FOR_YOU: '1' }).get({ authorization: '' });
		assert.equal(result.status, 401);
		assert.equal(result.text.includes('recs'), false);
	});

	it('C4 is GET only and leaves every other path alone', async () => {
		const { handler } = build();
		const config = accountConfig();
		const post = await callRoute(handler, { method: 'POST', path: PATH, headers: { authorization: `Bearer ${sessionToken(config)}` } });
		assert.equal(post.status, 405);
		assert.equal((await callRoute(handler, { method: 'GET', path: '/api/capabilities/x' })).handled, false);
	});
});

describe('the bridge serves GET /api/capabilities', () => {
	it('C5 answers through the real dispatch', async (t) => {
		const { base, config } = await startBridgeWorld(t);
		const response = await send(base, PATH, { token: sessionToken(config) });
		assert.equal(response.status, 200);
		assert.deepEqual(Object.keys(response.body.capabilities).sort(), ['appApprovals', 'h6Attach', 'mediaSign', 'publish', 'recs']);
	});
});
