/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-ratelimit-shared.test.mjs                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Ruling BL4: takeToken buckets shared through the bridge's Redis. Two module instances
// (query-string imports) stand in for two bridge processes on one Redis.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createKv } from '../../scripts/bridge-kv.mjs';
import { respServer, storeHandler } from './fake-redis.mjs';

const LIMIT = { capacity: 3, refillPerSec: 0.01 };
let instance = 0;
const freshProcess = () => import(`../../scripts/bridge-ratelimit.mjs?process=${++instance}`);

async function twoBridges(t, handler = storeHandler()) {
	const server = await respServer(handler);
	const kvA = createKv({ redisUrl: server.url, required: true });
	const kvB = createKv({ redisUrl: server.url, required: true });
	await Promise.all([kvA.ready({ timeoutMs: 1_000 }), kvB.ready({ timeoutMs: 1_000 })]);
	const [a, b] = await Promise.all([freshProcess(), freshProcess()]);
	const unbind = [a.bindRateLimitStore(kvA), b.bindRateLimitStore(kvB)];
	t.after(async () => { unbind.forEach((each) => each()); kvA.close(); kvB.close(); await server.close(); });
	return { a, b, server };
}

describe('takeToken shared through redis', () => {
	it('two processes spend one budget', async (t) => {
		const { a, b } = await twoBridges(t);
		await a.takeToken('u1', LIMIT);
		await a.takeToken('u1', LIMIT);
		await b.takeToken('u1', LIMIT);
		await assert.rejects(b.takeToken('u1', LIMIT), (error) => error.status === 429 && error.retryAfterSec >= 1);
		await b.takeToken('u2', LIMIT); // another key has its own budget
	});

	it('without a store each process keeps its own budget (the doubling BL4 removes)', async () => {
		const [a, b] = await Promise.all([freshProcess(), freshProcess()]);
		for (const limiter of [a, b, a, b, a, b]) await limiter.takeToken('solo', LIMIT);
		assert.throws(() => a.takeToken('solo', LIMIT), (error) => error.status === 429);
	});

	it('counts in one MULTI/EXEC with the expiry set only on the first hit', async (t) => {
		const { a, server } = await twoBridges(t);
		await a.takeToken('shape', LIMIT);
		const sent = server.commands.filter((command) => command[0] !== 'PING');
		assert.deepEqual(sent, [
			['MULTI'], ['INCR', 'osb:rl:take:shape'], ['PEXPIRE', 'osb:rl:take:shape', '300000', 'NX'], ['PTTL', 'osb:rl:take:shape'], ['EXEC'],
		]);
	});

	it('the window expires: retryAfterSec is the TTL left, then the budget returns', async (t) => {
		let clock = 1_000_000;
		const { a, b } = await twoBridges(t, storeHandler({ now: () => clock }));
		const at = () => ({ ...LIMIT, now: clock });
		await a.takeToken('ttl', at());
		await a.takeToken('ttl', at());
		clock += 100_000;
		await b.takeToken('ttl', at());
		await assert.rejects(b.takeToken('ttl', at()), (error) => error.status === 429 && error.retryAfterSec === 200);
		clock += 200_000;
		await b.takeToken('ttl', at());
	});
});

describe('takeToken with redis down', () => {
	async function downBridge(t, log = () => {}) {
		const kv = createKv({ redisUrl: 'redis://127.0.0.1:1', required: true, logger: () => {} });
		const limiter = await freshProcess();
		const unbind = limiter.bindRateLimitStore(kv, { log });
		t.after(() => { unbind(); kv.close(); });
		return limiter;
	}

	it('falls back to the local bucket by default, never unlimited', async (t) => {
		const limiter = await downBridge(t);
		for (let i = 0; i < LIMIT.capacity; i += 1) assert.equal(await limiter.takeToken('down', LIMIT), true);
		assert.throws(() => limiter.takeToken('down', LIMIT), (error) => error.status === 429);
	});

	it("refuses with the store's 503 when the limiter asks for 'refuse'", async (t) => {
		const limiter = await downBridge(t);
		await assert.rejects(limiter.takeToken('box', { ...LIMIT, whenStoreDown: 'refuse' }), (error) => error.status === 503);
	});

	it('counts each fallback by label and logs at most once a minute, without the key (ruling 346 RJ6)', async (t) => {
		const lines = [];
		const limiter = await downBridge(t, (line) => lines.push(line));
		const start = 1_000_000;
		await limiter.takeToken('session-refresh:fam-secret-1', { ...LIMIT, now: start });
		await limiter.takeToken('session-refresh:fam-secret-2', { ...LIMIT, now: start + 59_000 });
		await limiter.takeToken('session-revoke:user-secret', { ...LIMIT, now: start + 59_500 });
		assert.equal(limiter.fallbackCount('session-refresh'), 2);
		assert.equal(limiter.fallbackCount('session-revoke'), 1);
		assert.equal(lines.length, 1);
		await limiter.takeToken('session-refresh:fam-secret-3', { ...LIMIT, now: start + 60_000 });
		assert.equal(lines.length, 2);
		assert.ok(lines.every((line) => !/secret/.test(line)), lines.join('\n'));
		await assert.rejects(limiter.takeToken('session-refuse:x', { ...LIMIT, whenStoreDown: 'refuse', now: start + 200_000 }));
		assert.equal(limiter.fallbackCount('session-refuse'), 0, 'a refusal is not a fallback');
	});
});
