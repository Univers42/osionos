// The "This computer" header's right-click menu (VS Code's folder header: Add Folder…, Refresh,
// Collapse All). Refresh and Collapse All reach the files frame as one message naming the act, which
// the frame applies to every folder tree it shows; anything else reads as null.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { QuotaStorage } from "./quota-storage.ts";

Object.defineProperty(globalThis, "localStorage", { value: new QuotaStorage(), configurable: true });

const { EDITOR_TREES, readAppToEditor } = await import("../../src/features/machines/model/editorFrameProtocol.ts");
const { MACHINE_SECTION, machineSectionId, useMachineExplorer } = await import("../../src/features/machines/model/machineExplorerStore.ts");
const { thisComputerMenuItems } = await import("../../src/widgets/activity-rail/model/thisComputerMenuItems.ts");
const { applyTreesRequest } = await import("../../src/editor-client/treesRequest.ts");

const initial = useMachineExplorer.getState();
beforeEach(() => useMachineExplorer.setState({ ...initial, collapsed: { ...initial.collapsed }, treeRequests: {} }, true));

test("the header menu offers Add Folder…, then Refresh and Collapse All", () => {
  assert.deepEqual(thisComputerMenuItems().map(({ id, label, group }) => [id, label, group]), [
    ["add", "Add Folder…", 0],
    ["refresh", "Refresh", 1],
    ["collapse", "Collapse All", 1],
  ]);
});

test("the app may ask a folders frame to refresh or collapse its trees, and nothing else", () => {
  for (const act of ["refresh", "collapse"]) assert.deepEqual(readAppToEditor({ type: EDITOR_TREES, act }), { type: EDITOR_TREES, act });
  assert.equal(readAppToEditor({ type: EDITOR_TREES, act: "delete" }), null);
  assert.equal(readAppToEditor({ type: EDITOR_TREES }), null);
});

test("each request bumps its own section's counter and leaves the section folded as it was", () => {
  const before = useMachineExplorer.getState().collapsed;
  useMachineExplorer.getState().requestTrees("refresh");
  useMachineExplorer.getState().requestTrees("collapse");
  useMachineExplorer.getState().requestTrees("refresh", machineSectionId("m1"));
  const { treeRequests, collapsed } = useMachineExplorer.getState();
  assert.deepEqual(treeRequests[MACHINE_SECTION], { act: "collapse", n: 2 });
  assert.deepEqual(treeRequests[machineSectionId("m1")], { act: "refresh", n: 1 });
  assert.deepEqual(collapsed, before);
  useMachineExplorer.getState().forget(machineSectionId("m1"));
  assert.equal(useMachineExplorer.getState().treeRequests[machineSectionId("m1")], undefined);
});

test("the frame applies the act to every tree it shows", () => {
  const calls: string[] = [];
  const tree = (name: string) => ({ refresh: () => calls.push(`${name}:refresh`), collapseAll: () => calls.push(`${name}:collapse`) });
  applyTreesRequest("collapse", [tree("a"), tree("b")]);
  applyTreesRequest("refresh", [tree("a")]);
  assert.deepEqual(calls, ["a:collapse", "b:collapse", "a:refresh"]);
});
