// H7 HC55: the 3D stage only runs where it can and should — WebGL present, motion allowed —
// and only one stage holds a WebGL context at a time; every other case keeps the 2D portraits.

import assert from "node:assert/strict";
import test from "node:test";

import { BOT_KEYS } from "@/shared/config/bots";
import { BOT_FORMS } from "@/widgets/bot-stage/model/forms";
import { acquireStage, stageHolder, stageMode, subscribeStage } from "@/widgets/bot-stage/model/stageLease";

test("every roster bot has exactly one 3D form, and no form exists outside the roster", () => {
  assert.deepEqual(Object.keys(BOT_FORMS).sort(), [...BOT_KEYS].sort());
});

test("no WebGL or reduced motion keeps the 2D portraits", () => {
  assert.equal(stageMode({ webgl: false, reducedMotion: false, leased: true }), "fallback");
  assert.equal(stageMode({ webgl: true, reducedMotion: true, leased: true }), "fallback");
  assert.equal(stageMode({ webgl: true, reducedMotion: false, leased: false }), "fallback");
  assert.equal(stageMode({ webgl: true, reducedMotion: false, leased: true }), "3d");
});

test("only one stage holds the WebGL lease; releasing it frees it for the next", () => {
  const first = acquireStage();
  assert.ok(first);
  assert.equal(acquireStage(), null);
  first();
  first();
  const second = acquireStage();
  assert.ok(second);
  second();
});

test("the lease names its holder and tells subscribers when it changes hands", () => {
  const owner = Symbol("stage");
  let changes = 0;
  const unsubscribe = subscribeStage(() => { changes += 1; });
  const release = acquireStage(owner);
  assert.ok(release);
  assert.equal(stageHolder(), owner);
  assert.equal(acquireStage(Symbol("other")), null);
  release();
  release();
  assert.equal(stageHolder(), null);
  assert.equal(changes, 2);
  unsubscribe();
});
