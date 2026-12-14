// R8: a restored tab of a machine's file reads before that machine's link is up, and main answers
// Interrupted (MS8). The tab reads again on a bounded backoff, so it loads once the link is ready.
import assert from "node:assert/strict";
import test from "node:test";

import { REREAD_LIMIT, readRetryingInterrupted, rereadDelayOf } from "../../src/editor-client/fileReadRetry.ts";
import { fsError } from "../../src/features/ide/vfs/errors.ts";

test("only an Interrupted read is read again, at 1, 2, 4 … s capped at 30 s, and not past the limit", () => {
  const interrupted = fsError("Interrupted");
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((attempt) => rereadDelayOf(interrupted, attempt)), [1000, 2000, 4000, 8000, 16000, 30000]);
  assert.equal(rereadDelayOf(interrupted, REREAD_LIMIT), 30000);
  assert.equal(rereadDelayOf(interrupted, REREAD_LIMIT + 1), null);
  assert.equal(rereadDelayOf(fsError("NotFound"), 1), null);
  assert.equal(rereadDelayOf(fsError("PermissionDenied"), 1), null);
  assert.equal(rereadDelayOf(new Error("boom"), 1), null);
});

function harness(answers: Array<() => Promise<string>>) {
  const settled: Array<{ value: string } | { error: unknown }> = [];
  const waits: number[] = [];
  const queued: Array<() => void> = [];
  let reads = 0;
  const stop = readRetryingInterrupted({
    read: () => answers[Math.min(reads++, answers.length - 1)](),
    settle: (result) => settled.push(result),
    schedule: (run, ms) => { waits.push(ms); queued.push(run); return () => queued.splice(queued.indexOf(run), 1); },
  });
  const tick = async () => { await new Promise((resolve) => setImmediate(resolve)); };
  const fire = async () => { queued.shift()?.(); await tick(); };
  return { settled, waits, queued, stop, tick, fire, reads: () => reads };
}

test("a read interrupted twice loads on the third try, with no action from the person", async () => {
  const cut = () => Promise.reject(fsError("Interrupted"));
  const world = harness([cut, cut, () => Promise.resolve("text")]);
  await world.tick();
  await world.fire();
  await world.fire();
  assert.equal(world.reads(), 3);
  assert.deepEqual(world.waits, [1000, 2000]);
  assert.deepEqual(world.settled.at(-1), { value: "text" });
  assert.equal(world.queued.length, 0);
});

test("a read refused for another reason settles once and is not read again", async () => {
  const world = harness([() => Promise.reject(fsError("NotFound"))]);
  await world.tick();
  assert.equal(world.settled.length, 1);
  assert.equal(world.queued.length, 0);
});

test("a tab that stops waiting cancels its next read and ignores a late answer", async () => {
  let answer: (value: string) => void = () => undefined;
  const world = harness([() => Promise.reject(fsError("Interrupted")), () => new Promise((resolve) => { answer = resolve; })]);
  await world.tick();
  await world.fire();
  world.stop();
  answer("late");
  await world.tick();
  assert.equal(world.settled.length, 1);
  assert.equal(world.queued.length, 0);
});

test("a link that never comes up stops after the limit", async () => {
  const world = harness([() => Promise.reject(fsError("Interrupted"))]);
  await world.tick();
  while (world.queued.length > 0) await world.fire();
  assert.equal(world.reads(), REREAD_LIMIT + 1);
});
