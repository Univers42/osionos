/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-session-refresh-store-down.test.mjs         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Ruling 346 (#346): a refresh and a session revoke while the bridge's Redis is down or
 * hung. Only their rate limits fall back to the process's own bucket; revocation, the
 * cut-off and reuse detection live in Postgres and still win. Sign-ins go through a
 * second bridge on the same rows with a working store, because the handoff stays
 * fail-closed on Redis (RJ2).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createKv } from '../../scripts/bridge-kv.mjs';
import { fallbackCount } from '../../scripts/bridge-ratelimit.mjs';
import { SessionCutoffs } from '../../scripts/bridge-session-cutoff.mjs';
import { USER_A, USER_B, sendJson, sessionConfig, startSessionBridge } from './support/session-world.mjs';
import { refreshWith, signIn } from './support/session-signin.mjs';
import { respServer, storeHandler } from './fake-redis.mjs';

const CLOSED_PORT = 'redis://127.0.0.1:1';
const quiet = { warn() {}, info() {} };
const revokeWith = (base, accessToken, id) =>
	sendJson(base, `/api/account/sessions/${id}`, { method: 'DELETE', headers: { authorization: `Bearer ${accessToken}` } });

function enforcedCutoffs(clock) {
	const tracker = new SessionCutoffs({ enforced: true, now: () => clock.at, log: quiet });
	tracker.completeLoad(new Map(), tracker.beginLoad());
	return tracker;
}

/**
 * The drill's `docker pause` leg: a Redis that completed the handshake and then stops
 * answering, so the limiter's INCR waits out the kv's command timeout.
 */
async function hungRedis(t) {
	const answer = storeHandler();
	const redis = await respServer((command, ...rest) => (command[0] === 'INCR' ? null : answer(command, ...rest)));
	t.after(() => redis.close());
	return redis;
}

/**
 * `signIn` goes through a bridge with a working store; `base` is a bridge on the same rows
 * whose required Redis is `redisUrl` (closed port by default).
 */
async function outage(t, { redisUrl = CLOSED_PORT, fail = null, cutoffs = false } = {}) {
	const clock = { at: Date.now() };
	const config = sessionConfig({ now: () => clock.at });
	if (cutoffs) config.sessionCutoffs = enforcedCutoffs(clock);
	const up = await startSessionBridge({ config, clock, t, fail });
	const kv = createKv({ redisUrl, required: true, logger: quiet });
	t.after(() => kv.close());
	const down = await startSessionBridge({ config: { ...config, redisUrl }, kv, clock, t, store: up.store });
	return { clock, config, kv, store: up.store, base: down.base, signIn: (user) => signIn(up.base, user) };
}

describe('a refresh while Redis is down (RJ7, RJ8)', () => {
	it('RJ7: rotates on a closed port, and the parent gets its child row', async (t) => {
		const world = await outage(t);
		const before = fallbackCount('session-refresh');
		const first = await world.signIn();
		const rotated = await refreshWith(world.base, first.refreshToken);
		assert.equal(rotated.status, 200, rotated.text);
		assert.notEqual(rotated.body.refreshToken, first.refreshToken);
		const [parent, child] = world.store.rows();
		assert.equal(child.parent_id, parent.id);
		assert.equal(parent.revoked_at, undefined);
		assert.ok(fallbackCount('session-refresh') > before, 'RJ6: the fallback is counted');
	});

	it('RJ8: answers 200 within commandTimeoutMs + 500 ms on a hung listener', async (t) => {
		const redis = await hungRedis(t);
		const world = await outage(t, { redisUrl: redis.url });
		await world.kv.ready({ timeoutMs: 1_000 });
		const first = await world.signIn();
		const started = performance.now();
		const rotated = await refreshWith(world.base, first.refreshToken);
		const elapsed = performance.now() - started;
		assert.equal(rotated.status, 200, rotated.text);
		assert.ok(elapsed <= 1_500, `took ${Math.round(elapsed)} ms`);
		assert.ok(redis.commands.some((command) => command[0] === 'INCR'), 'the limiter reached the hung store');
	});
});

describe('revocation still wins while Redis is down (RJ9)', () => {
	it('refuses a revoked holder with 401 session_revoked', async (t) => {
		const world = await outage(t);
		const first = await world.signIn();
		world.store.rows()[0].revoked_at = new Date().toISOString();
		const answer = await refreshWith(world.base, first.refreshToken);
		assert.equal(answer.status, 401);
		assert.equal(answer.body.code, 'session_revoked');
	});

	it('refuses a family signed in before a logout-everywhere cut-off', async (t) => {
		const world = await outage(t, { cutoffs: true });
		const first = await world.signIn();
		world.clock.at += 2000;
		const child = await refreshWith(world.base, first.refreshToken);
		assert.equal(child.status, 200, child.text);
		world.config.sessionCutoffs.entries.set(USER_A, (first.claims.iat_ms + 1000) * 1000);
		const answer = await refreshWith(world.base, child.body.refreshToken);
		assert.equal(answer.status, 401);
		assert.equal(answer.body.code, 'session_revoked');
	});

	it('revokes the new child when the family was revoked between the read and the insert', async (t) => {
		const state = { armed: false, store: null };
		const world = await outage(t, {
			fail: (call) => {
				if (state.armed && call.method === 'POST' && call.table === 'osionos_sessions') {
					for (const row of state.store.rows()) row.revoked_at = new Date().toISOString();
				}
				return null;
			},
		});
		state.store = world.store;
		const first = await world.signIn();
		state.armed = true;
		const answer = await refreshWith(world.base, first.refreshToken);
		assert.equal(answer.status, 401);
		assert.equal(answer.body.code, 'session_revoked');
		assert.ok(world.store.rows().every((row) => row.revoked_at));
	});
});

describe('reuse detection while Redis is down (RJ10)', () => {
	it('revokes the whole family on a second use of the parent', async (t) => {
		const world = await outage(t);
		const first = await world.signIn();
		const second = await refreshWith(world.base, first.refreshToken);
		assert.equal(second.status, 200, second.text);
		const replay = await refreshWith(world.base, first.refreshToken);
		assert.equal(replay.status, 401);
		assert.equal(replay.body.code, 'refresh_token_reused');
		assert.ok(world.store.rows().every((row) => row.revoked_at && row.revoked_reason === 'refresh_reuse'));
		assert.equal((await refreshWith(world.base, second.body.refreshToken)).body.code, 'session_revoked');
	});

	it('treats a lost insert race (23505 on parent_id) as a reuse', async (t) => {
		const world = await outage(t, {
			fail: (call) => (call.method === 'POST' && call.table === 'osionos_sessions' && call.body.parent_id ? { status: 409, body: { code: '23505' } } : null),
		});
		const first = await world.signIn();
		const raced = await refreshWith(world.base, first.refreshToken);
		assert.equal(raced.status, 401);
		assert.equal(raced.body.code, 'refresh_token_reused');
		assert.ok(world.store.rows().every((row) => row.revoked_reason === 'refresh_reuse'));
	});

	it('lets exactly one of two concurrent refreshes win', async (t) => {
		const world = await outage(t);
		const first = await world.signIn();
		const answers = await Promise.all([refreshWith(world.base, first.refreshToken), refreshWith(world.base, first.refreshToken)]);
		assert.deepEqual(answers.map((each) => each.status).sort(), [200, 401]);
		assert.ok(world.store.rows().every((row) => row.revoked_at));
	});
});

describe('the refresh limit while Redis is down and after it is back (RJ5, RJ11)', () => {
	it('admits 60 per family, answers the 61st 429, and shares the window again once Redis is back', async (t) => {
		const handler = storeHandler();
		let redis = await respServer(handler);
		const port = Number(new URL(redis.url).port);
		const world = await outage(t, { redisUrl: redis.url });
		t.after(() => redis.close());
		await world.kv.ready({ timeoutMs: 1_000 });
		const spent = await world.signIn();
		const spare = await world.signIn();
		await redis.close();
		let token = spent.refreshToken;
		for (let attempt = 1; attempt <= 60; attempt += 1) {
			const rotated = await refreshWith(world.base, token);
			assert.equal(rotated.status, 200, `refresh ${attempt}: ${rotated.text}`);
			token = rotated.body.refreshToken;
		}
		const refused = await refreshWith(world.base, token);
		assert.equal(refused.status, 429);
		assert.equal(refused.body.code, 'rate_limited');
		assert.ok(Number(refused.headers.get('retry-after')) >= 1);
		assert.equal((await refreshWith(world.base, spare.refreshToken)).status, 200, 'another family is unaffected');

		redis = await respServer(handler, { port });
		await world.kv.ready({ timeoutMs: 3_000 });
		const resumed = await world.signIn();
		token = resumed.refreshToken;
		for (let attempt = 0; attempt < 3; attempt += 1) token = (await refreshWith(world.base, token)).body.refreshToken;
		const key = `rl:take:session-refresh%3A${resumed.claims.jti}`;
		assert.ok(redis.commands.some((command) => command[0] === 'INCR' && command[1] === `osb:${key}`));
		assert.ok(Number(await world.kv.get(key)) >= 1);
	});
});

describe('a session revoke while Redis is down (RJ5, RJ12)', () => {
	it('revokes the row, then answers the 31st call in the window 429', async (t) => {
		const world = await outage(t);
		const victim = await world.signIn(USER_B);
		const before = fallbackCount('session-revoke');
		assert.equal((await revokeWith(world.base, victim.accessToken, victim.claims.jti)).status, 204);
		assert.ok(world.store.rows().find((row) => row.id === victim.claims.jti).revoked_at);
		assert.ok(fallbackCount('session-revoke') > before, 'RJ6: the fallback is counted');
		const caller = await world.signIn(USER_B);
		for (let call = 2; call <= 30; call += 1) {
			assert.equal((await revokeWith(world.base, caller.accessToken, randomUUID())).status, 404, `call ${call}`);
		}
		const refused = await revokeWith(world.base, caller.accessToken, randomUUID());
		assert.equal(refused.status, 429);
		assert.equal(refused.body.code, 'rate_limited');
		assert.ok(Number(refused.headers.get('retry-after')) >= 1);
	});
});
