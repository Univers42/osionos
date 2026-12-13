// The Explorer's section layout once machines added over SSH get their own sections: ids are open
// ended, a section the store has never seen falls back (a new machine opens, weight 1), each
// section has its own "Open Folder" counter, forgetting a machine drops what was saved for it, and
// the layout saved before machines existed still loads as it was.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { QuotaStorage } from "./quota-storage.ts";

const storage = new QuotaStorage();
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

const { CLOUD_SECTION, MACHINE_SECTION, machineSectionId, sectionCollapsed, sectionWeight, mergeExplorerLayout, useMachineExplorer } =
  await import("../../src/features/machines/model/machineExplorerStore.ts");

const KEY = "osionos:machine-explorer";
const MACHINE = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const initial = useMachineExplorer.getState();

beforeEach(() => {
  storage.clear();
  useMachineExplorer.setState({ ...initial, collapsed: { ...initial.collapsed }, weight: { ...initial.weight }, openFolderRequests: {} }, true);
});

test("the layout saved before machines existed still loads as it was", async () => {
  storage.setItem(KEY, JSON.stringify({ state: { collapsed: { cloud: true, machine: false }, weight: { cloud: 0.4, machine: 1.6 }, used: true }, version: 0 }));
  await useMachineExplorer.persist.rehydrate();
  const state = useMachineExplorer.getState();
  assert.equal(sectionCollapsed(state.collapsed, CLOUD_SECTION), true);
  assert.equal(sectionCollapsed(state.collapsed, MACHINE_SECTION), false);
  assert.equal(sectionWeight(state.weight, CLOUD_SECTION), 0.4);
  assert.equal(sectionWeight(state.weight, MACHINE_SECTION), 1.6);
  assert.equal(state.used, true);
  assert.deepEqual(state.openFolderRequests, {});
});

test("a saved layout with broken entries keeps only the well-formed ones", () => {
  const merged = mergeExplorerLayout(
    { collapsed: { cloud: "yes", machine: false, [machineSectionId(MACHINE)]: true }, weight: { cloud: -1, machine: Number.NaN, other: 2 }, used: 1 },
    initial,
  );
  assert.deepEqual(merged.collapsed, { cloud: false, machine: false, [machineSectionId(MACHINE)]: true });
  assert.deepEqual(merged.weight, { cloud: 1, machine: 1, other: 2 });
  assert.equal(merged.used, false);
  assert.equal(mergeExplorerLayout(null, initial).collapsed.machine, true);
  assert.equal(mergeExplorerLayout("garbage", initial).weight.cloud, 1);
});

test("the two first sections keep their defaults and a new machine opens with weight 1", () => {
  const { collapsed, weight } = useMachineExplorer.getState();
  assert.equal(sectionCollapsed(collapsed, CLOUD_SECTION), false);
  assert.equal(sectionCollapsed(collapsed, MACHINE_SECTION), true);
  assert.equal(sectionCollapsed(collapsed, machineSectionId(MACHINE)), false);
  assert.equal(sectionWeight(weight, machineSectionId(MACHINE)), 1);
});

test("a machine section folds, resizes and asks for a folder on its own", () => {
  const id = machineSectionId(MACHINE);
  const store = useMachineExplorer.getState();
  store.toggle(id);
  assert.equal(sectionCollapsed(useMachineExplorer.getState().collapsed, id), true);
  store.resize(MACHINE_SECTION, 0.5, id, 1.5);
  assert.equal(sectionWeight(useMachineExplorer.getState().weight, id), 1.5);
  store.requestOpenFolder(id);
  const after = useMachineExplorer.getState();
  assert.equal(sectionCollapsed(after.collapsed, id), false);
  assert.deepEqual(after.openFolderRequests, { [id]: 1 });
});

test("Open Folder with no section named still asks this computer", () => {
  useMachineExplorer.getState().requestOpenFolder();
  const state = useMachineExplorer.getState();
  assert.equal(state.collapsed[MACHINE_SECTION], false);
  assert.deepEqual(state.openFolderRequests, { [MACHINE_SECTION]: 1 });
});

test("forgetting a machine drops its saved entries and leaves the others", () => {
  const id = machineSectionId(MACHINE);
  const store = useMachineExplorer.getState();
  store.toggle(id);
  store.resize(MACHINE_SECTION, 0.5, id, 1.5);
  store.requestOpenFolder(id);
  useMachineExplorer.getState().forget(id);
  const state = useMachineExplorer.getState();
  assert.equal(id in state.collapsed, false);
  assert.equal(id in state.weight, false);
  assert.equal(id in state.openFolderRequests, false);
  assert.equal(state.weight[MACHINE_SECTION], 0.5);
  const saved = JSON.parse(storage.getItem(KEY) ?? "{}");
  assert.equal(id in saved.state.collapsed, false);
  assert.equal(id in saved.state.weight, false);
  assert.equal("openFolderRequests" in saved.state, false);
});

test("a machine's section id is its own, apart from the two fixed sections", () => {
  assert.notEqual(machineSectionId(MACHINE), CLOUD_SECTION);
  assert.notEqual(machineSectionId(MACHINE), MACHINE_SECTION);
  assert.equal(machineSectionId(MACHINE), machineSectionId(MACHINE));
});
