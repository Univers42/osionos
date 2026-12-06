/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-ratelimit.mjs                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/26 10:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The bridge's per-user rate limits, in two stages:
 * 1. a token bucket in this process (`capacity` burst, `refillPerSec` rate), checked
 *    synchronously, so a caller that does not await still gets its 429 as a throw;
 * 2. once a shared store is bound (the bridge's Redis, bridge-api.mjs), a fixed window
 *    shared by every bridge process on that Redis, so a second bridge (beta,
 *    ai-dev-bridge) does not double the budget (ruling BL4). It is the returned
 *    promise: a call site must await it, which tests/bridge/bridge-ratelimit-awaited
 *    checks for every call.
 */

import { httpError } from './bridge-social-core.mjs';

const buckets = new Map(); // key -> { tokens, updatedAt, retainMs }
const PRUNE_AFTER_MS = 5 * 60_000;
let opsSincePrune = 0;
let sharedStore = null;
const FALLBACK_LOG_EVERY_MS = 60_000;
const fallbacks = new Map(); // key label (the text before the first ':') -> count
let logFallback = (line) => console.warn(line);
let lastFallbackLogAt = -Infinity;

/** Drop idle buckets so a long-lived process doesn't accumulate them forever. */
function maybePrune(now) {
	if (++opsSincePrune < 500) return;
	opsSincePrune = 0;
	for (const [key, bucket] of buckets.entries()) {
		if (now - bucket.updatedAt > (bucket.retainMs ?? PRUNE_AFTER_MS)) buckets.delete(key);
	}
}

const tooMany = (retrySec) => Object.assign(httpError(`Too many requests — slow down and retry in ${retrySec}s.`, 429), { retryAfterSec: retrySec });

/**
 * Bind the shared store (a bridge-kv `createKv` with `incrWindow`); returns the unbind.
 * Unbound, the limits are per process, as they were before the store existed. `log`
 * receives the store-down fallback line.
 */
export function bindRateLimitStore(store, { log } = {}) {
	sharedStore = store;
	if (log) logFallback = log;
	return () => {
		if (sharedStore === store) sharedStore = null;
	};
}

/** How many takes under this key label fell back to the local bucket (ruling 346 RJ6). */
export const fallbackCount = (label) => fallbacks.get(label) ?? 0;

/**
 * Counted per label; the line is at most one a minute and names labels and totals only,
 * never a key: a key carries a user id or a session family.
 */
function noteFallback(key, now) {
	const colon = key.indexOf(':');
	const label = colon > 0 ? key.slice(0, colon) : 'unlabelled';
	fallbacks.set(label, fallbackCount(label) + 1);
	if (now - lastFallbackLogAt < FALLBACK_LOG_EVERY_MS) return;
	lastFallbackLogAt = now;
	const totals = [...fallbacks].map(([name, count]) => `${name}=${count}`).join(' ');
	logFallback(`[osionos-bridge] rate-limit store down: limits fell back to this process's bucket (totals: ${totals})`);
}

function takeLocalToken(key, { capacity, refillPerSec, retainMs, now }) {
	maybePrune(now);
	let bucket = buckets.get(key);
	if (!bucket) {
		bucket = { tokens: capacity, updatedAt: now, retainMs };
		buckets.set(key, bucket);
	}
	const elapsedSec = Math.max(0, now - bucket.updatedAt) / 1000;
	bucket.tokens = Math.min(capacity, bucket.tokens + elapsedSec * refillPerSec);
	bucket.updatedAt = now;
	if (bucket.tokens < 1) throw tooMany(Math.ceil((1 - bucket.tokens) / refillPerSec));
	bucket.tokens -= 1;
}

// Caveat: a fixed window of `capacity` hits per capacity/refillPerSec keeps the steady
// rate but not the bucket's shape: a user who bursts the whole capacity and then keeps to
// the refill rate is refused until the window ends, where the bucket alone would admit
// them; and across a window boundary up to 2 × capacity get through (the local bucket
// still caps one process's burst). The window starts at the first hit (PEXPIRE NX), not
// on a clock edge, so retryAfterSec is the time actually left.
async function takeSharedToken(store, key, { capacity, refillPerSec, whenStoreDown, now }) {
	const windowMs = Math.max(1, Math.round((capacity / refillPerSec) * 1000));
	let hit;
	try {
		hit = await store.incrWindow(`rl:take:${encodeURIComponent(key)}`, windowMs);
	} catch (error) {
		// Caveat: with the store down, every process falls back to its own bucket, so N
		// bridges admit up to N × the limit until Redis answers again; never unlimited,
		// because the local bucket above already ran. `whenStoreDown: 'refuse'` is for
		// limits whose overrun costs compute the box pays for (sandbox creates, code
		// runs): those answer the store's 503 instead.
		if (whenStoreDown === 'refuse') throw error;
		noteFallback(key, now);
		return true;
	}
	if (hit.count > capacity) throw tooMany(Math.max(1, Math.ceil(hit.ttlMs / 1000)));
	return true;
}

/**
 * Consume one token from `key`; throw (or reject) 429 with `retryAfterSec` when it is spent.
 * `capacity` is the burst size, `refillPerSec` the steady-state rate. `retainMs` keeps an
 * idle local bucket past the 5-minute prune, which an hourly limit needs (a pruned bucket
 * restarts full). `whenStoreDown: 'refuse'` fails closed when the shared store is down;
 * the default falls back to this process's bucket.
 * Caveat: retainMs is read from the call that creates the bucket; a local bucket is lost
 * on a bridge restart, so without a store a limit is per process lifetime.
 */
export function takeToken(key, { capacity, refillPerSec, retainMs, whenStoreDown = 'local', now = Date.now() }) {
	takeLocalToken(key, { capacity, refillPerSec, retainMs, now });
	if (!sharedStore) return Promise.resolve(true);
	const shared = takeSharedToken(sharedStore, key, { capacity, refillPerSec, whenStoreDown, now });
	// A call site that forgets the await loses the shared stage, never the process.
	shared.catch(() => {});
	return shared;
}
