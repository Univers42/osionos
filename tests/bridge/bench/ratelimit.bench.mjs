/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ratelimit.bench.mjs                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Added latency per takeToken check once the buckets are shared through Redis (ruling BL4).
// The local bucket alone (unbound) against the shared stage on a real Redis, BENCH_REDIS_URL
// (e.g. a redis:7-alpine container). The in-repo fake Redis is not used: it answers each
// command in its own write and measures Nagle, not Redis (41 ms per check, 2026-12-06).
// Checks run one after another, as a request waits on one.
// Caveat: loopback on one host; the bridge reaches its Redis over a docker network, so live
// adds that hop. Sequential only: concurrent checks pipeline on the one socket and cost less.

import { performance } from 'node:perf_hooks';
import { createKv } from '../../../scripts/bridge-kv.mjs';

const SAMPLES = Math.max(200, Number(process.env.BENCH_SAMPLES ?? 2000));
const LIMIT = { capacity: 1e9, refillPerSec: 1e9 };
const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

async function measure(label, kv) {
	const limiter = await import(`../../../scripts/bridge-ratelimit.mjs?bench=${label}`);
	const unbind = kv ? limiter.bindRateLimitStore(kv) : () => {};
	for (let index = 0; index < 100; index += 1) await limiter.takeToken(`warm:${index}`, LIMIT);
	const times = [];
	for (let index = 0; index < SAMPLES; index += 1) {
		const started = performance.now();
		await limiter.takeToken(`bench:${index % 50}`, LIMIT);
		times.push(performance.now() - started);
	}
	unbind();
	times.sort((a, b) => a - b);
	const p50 = quantile(times, 0.5);
	const p95 = quantile(times, 0.95);
	console.log(`${label.padEnd(12)} n=${SAMPLES} p50=${(p50 * 1000).toFixed(1)}µs p95=${(p95 * 1000).toFixed(1)}µs p99=${(quantile(times, 0.99) * 1000).toFixed(1)}µs`);
	return p50;
}

async function withKv(url, run) {
	const kv = createKv({ redisUrl: url, required: true });
	try {
		await kv.ready({ timeoutMs: 2_000 });
		return await run(kv);
	} finally {
		kv.close();
	}
}

if (!process.env.BENCH_REDIS_URL) {
	console.log('SKIP: set BENCH_REDIS_URL=redis://host:port to measure the shared stage.');
	process.exit(0);
}
const local = await measure('local', null);
const viaRedis = await withKv(process.env.BENCH_REDIS_URL, (kv) => measure('redis', kv));
console.log(`added p50: ${((viaRedis - local) * 1000).toFixed(1)}µs per check`);
