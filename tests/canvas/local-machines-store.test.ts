// The Explorer's machine list between two polls: a connect answer updates one machine at once, and
// a forgotten machine leaves the list before the next poll confirms it.
import assert from "node:assert/strict";
import test from "node:test";

import { useLocalMachinesStore } from "../../src/features/machines/model/localMachinesStore.ts";
import type { LocalMachine } from "../../src/features/machines/model/localMachines.ts";

const A: LocalMachine = { id: "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b", label: "Studio", state: "offline", route: null, routes: ["Wi-Fi", "LAN"], notes: [] };
const B: LocalMachine = { ...A, id: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", label: "Pi" };

test("nothing is served until the desktop answers", () => {
  assert.deepEqual({ ...useLocalMachinesStore.getState(), patch: undefined, remove: undefined, publish: undefined }, { served: false, machines: [], patch: undefined, remove: undefined, publish: undefined });
});

test("a published answer replaces the list, a connect answer patches one machine, forget removes one", () => {
  const store = useLocalMachinesStore.getState();
  store.publish({ served: true, machines: [A, B] });
  store.patch(A.id, { state: "ready", route: "LAN" });
  assert.deepEqual(useLocalMachinesStore.getState().machines, [{ ...A, state: "ready", route: "LAN" }, B]);
  useLocalMachinesStore.getState().remove(B.id);
  assert.deepEqual(useLocalMachinesStore.getState().machines.map((machine) => machine.id), [A.id]);
  assert.equal(useLocalMachinesStore.getState().served, true);
});
