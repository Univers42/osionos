// #293: the app learned that an optional feature was off from that feature's own 404 (Home's
// "For you" strip, Settings > Published pages), and Chrome logs every 404 as a console error.
// It now asks the bridge once (GET /api/capabilities, a 200) and skips a route the bridge does
// not serve.

import assert from "node:assert/strict";
import test from "node:test";

import { createCapabilityReader, parseCapabilities } from "../../src/shared/api/capabilityReader.ts";

const NAMES = ["recs", "publish"] as const;

test("only a boolean the bridge sent counts; anything else is unknown", () => {
  assert.deepEqual(parseCapabilities(NAMES, { capabilities: { recs: true, publish: false } }), { recs: true, publish: false });
  assert.deepEqual(parseCapabilities(NAMES, { capabilities: { recs: "1", publish: null } }), {});
  assert.deepEqual(parseCapabilities(NAMES, {}), {});
  assert.deepEqual(parseCapabilities(NAMES, null), {});
});

test("one read per session token, shared by every caller", async () => {
  const reads: string[] = [];
  let token = "tok-a";
  const reader = createCapabilityReader(NAMES, {
    token: () => token,
    load: async (bearer) => { reads.push(bearer); return { capabilities: { recs: false, publish: true } }; },
  });
  assert.deepEqual(await Promise.all([reader.serves("recs"), reader.serves("publish"), reader.serves("recs")]), [false, true, false]);
  assert.deepEqual(reads, ["tok-a"]);
  token = "tok-b";
  await reader.serves("recs");
  assert.deepEqual(reads, ["tok-a", "tok-b"], "a new session asks again");
});

test("no session, a failed read or a missing field is null: the caller asks its route as before", async () => {
  const signedOut = createCapabilityReader(NAMES, { token: () => null, load: async () => { throw new Error("must not load"); } });
  assert.equal(await signedOut.serves("recs"), null);
  const failing = createCapabilityReader(NAMES, { token: () => "t", load: async () => { throw new Error("404"); } });
  assert.equal(await failing.serves("publish"), null);
  const partial = createCapabilityReader(NAMES, { token: () => "t", load: async () => ({ capabilities: { recs: true } }) });
  assert.equal(await partial.serves("publish"), null);
});

test("F18: a reader told to retry asks again once the wait after a failed read is over, then keeps the answer", async () => {
  let reads = 0;
  let clock = 1_000;
  const reader = createCapabilityReader(NAMES, {
    token: () => "t",
    load: async () => { if (++reads === 1) throw new Error("network"); return { capabilities: { recs: true } }; },
    retryFailedReadAfterMs: 10_000,
    now: () => clock,
  });
  assert.equal(await reader.serves("recs"), null);
  clock += 9_999;
  assert.equal(await reader.serves("recs"), null, "not before the wait is over");
  clock += 1;
  assert.equal(await reader.serves("recs"), true);
  clock += 60_000;
  assert.equal(await reader.serves("recs"), true);
  assert.equal(reads, 2);
});

test("by default a failed read stays null for the session, so a service without the route is asked once", async () => {
  let reads = 0;
  const reader = createCapabilityReader(NAMES, { token: () => "t", load: async () => { reads++; throw new Error("404"); } });
  assert.equal(await reader.serves("recs"), null);
  assert.equal(await reader.serves("recs"), null);
  assert.equal(reads, 1);
});
