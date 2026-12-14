// F14: a machine's frame, once shown, survives the link dropping back to Connecting (or to the idle
// a dropped link reads as before it is asked again), with the state's line above it. Only a state
// that cannot serve replaces it, and a frame never shown does not mount before the machine is ready.
import assert from "node:assert/strict";
import test from "node:test";

import { machineFrameView } from "../../src/features/machines/model/machineFrameView.ts";
import { MACHINE_STATES } from "../../src/features/machines/model/localMachines.ts";

const CANNOT_SERVE = ["offline", "needs-key", "key-changed", "no-ssh", "no-sftp", "unsupported"] as const;

test("a ready machine shows its frame, shown before or not", () => {
  assert.equal(machineFrameView("ready", false), "frame");
  assert.equal(machineFrameView("ready", true), "frame");
});

test("a frame already shown stays through Connecting and idle, its state's line above it", () => {
  assert.equal(machineFrameView("connecting", true), "frame-with-status");
  assert.equal(machineFrameView("idle", true), "frame-with-status");
});

test("a frame never shown waits behind the state panel until the machine is ready", () => {
  for (const state of MACHINE_STATES.filter((each) => each !== "ready")) assert.equal(machineFrameView(state, false), "status", state);
});

test("every state that cannot serve replaces the frame, even one already shown", () => {
  for (const state of CANNOT_SERVE) assert.equal(machineFrameView(state, true), "status", state);
});
