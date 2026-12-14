// Reading the machine list never dials (MS49), so an expanded machine section that reads `idle` asks
// for its link itself: once per stretch of idle, never from a folded section, never per poll or render.
import assert from "node:assert/strict";
import test from "node:test";

import { createIdleConnects } from "../../src/features/machines/model/idleConnects.ts";
import type { LocalMachine, MachineState } from "../../src/features/machines/model/localMachines.ts";

const ID = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const OTHER = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const machine = (state: MachineState, id = ID): LocalMachine => ({ id, label: "Studio", state, route: null, routes: ["LAN"], notes: [] });

function harness() {
  const asked: string[] = [];
  const pending: Array<() => void> = [];
  const connects = createIdleConnects((target) => {
    asked.push(target.id);
    return new Promise<void>((resolve) => pending.push(resolve));
  });
  const settle = async () => { for (const done of pending.splice(0)) done(); await new Promise((resolve) => setImmediate(resolve)); };
  return { asked, connects, settle };
}

const expanded = () => true;
const folded = () => false;

test("an expanded idle machine asks for its link once, however often it is observed", async () => {
  const { asked, connects, settle } = harness();
  for (let tick = 0; tick < 5; tick++) connects.observe([machine("idle")], expanded);
  await settle();
  connects.observe([machine("idle")], expanded);
  assert.deepEqual(asked, [ID]);
});

test("a folded section never connects, and unfolding it while idle asks once", () => {
  const { asked, connects } = harness();
  connects.observe([machine("idle")], folded);
  connects.observe([machine("idle")], folded);
  assert.deepEqual(asked, []);
  connects.observe([machine("idle")], expanded);
  connects.observe([machine("idle")], expanded);
  assert.deepEqual(asked, [ID]);
});

test("a new ask needs the state to leave idle and come back", async () => {
  const { asked, connects, settle } = harness();
  connects.observe([machine("idle")], expanded);
  await settle();
  connects.observe([machine("ready")], expanded);
  connects.observe([machine("idle")], expanded);
  assert.deepEqual(asked, [ID, ID]);
});

test("the Connecting shown while the ask runs does not re-arm it", () => {
  const { asked, connects } = harness();
  connects.observe([machine("idle")], expanded);
  connects.observe([machine("connecting")], expanded);
  connects.observe([machine("idle")], expanded);
  assert.deepEqual(asked, [ID]);
});

test("a failed ask that leaves the machine idle does not ask again", async () => {
  const { asked, connects, settle } = harness();
  connects.observe([machine("idle")], expanded);
  await settle();
  connects.observe([machine("idle")], expanded);
  assert.deepEqual(asked, [ID]);
});

test("only the expanded machines among several ask", () => {
  const { asked, connects } = harness();
  connects.observe([machine("idle"), machine("idle", OTHER), machine("offline", "11111111-2222-4333-8444-555555555555")], (id) => id === OTHER);
  assert.deepEqual(asked, [OTHER]);
});

test("a machine forgotten and added back under the same id asks again", async () => {
  const { asked, connects, settle } = harness();
  connects.observe([machine("idle")], expanded);
  await settle();
  connects.observe([], expanded);
  connects.observe([machine("idle")], expanded);
  assert.deepEqual(asked, [ID, ID]);
});
