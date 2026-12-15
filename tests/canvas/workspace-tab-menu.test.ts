// The editor tab strip's right-click menu (ruling workbench WB3): VS Code's close set, the file items
// for a file tab, and the splits. Which tabs each close removes is one pure function.
import assert from "node:assert/strict";
import test from "node:test";

import type { WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";
import { UNSAVED_MARK, tabMenuItems, tabsToClose } from "@/widgets/workspace-grid/model/tabMenu";

const page = (id: string): WorkspaceTab => ({ tabId: id, pageId: `p-${id}`, workspaceId: "w", kind: "page", title: id });
const file = (id: string, extra: Partial<WorkspaceTab> = {}): WorkspaceTab =>
  ({ tabId: id, pageId: `machine-file:k-${id}`, workspaceId: "", kind: "machine-file", title: id, fileKey: `k-${id}`, ...extra });
const ids = (items: { id: string }[]) => items.map((item) => item.id);
const pane = { tabs: [page("a"), file("b", { title: `${UNSAVED_MARK}b` }), page("c"), file("d")] };

test("Close Others keeps only the clicked tab", () => {
  assert.deepEqual(tabsToClose(pane, "c", "others"), ["a", "b", "d"]);
});

test("Close to the Right removes what follows the clicked tab", () => {
  assert.deepEqual(tabsToClose(pane, "b", "right"), ["c", "d"]);
  assert.deepEqual(tabsToClose(pane, "d", "right"), []);
});

test("Close Saved leaves a file with unsaved changes open; pages save themselves", () => {
  assert.deepEqual(tabsToClose(pane, "a", "saved"), ["a", "c", "d"]);
});

test("Close All removes every tab of the pane, and a tab not in the pane closes nothing", () => {
  assert.deepEqual(tabsToClose(pane, "a", "all"), ["a", "b", "c", "d"]);
  assert.deepEqual(tabsToClose(pane, "zz", "others"), []);
});

test("a page tab: the close set and the splits, no file items", () => {
  assert.deepEqual(ids(tabMenuItems({ tab: pane.tabs[0], pane, os: "mac" })),
    ["close", "closeOthers", "closeRight", "closeSaved", "closeAll", "splitRight", "splitDown"]);
});

test("a file on this computer adds both paths, the file manager and the Explorer view", () => {
  const items = tabMenuItems({ tab: pane.tabs[3], pane, os: "mac" });
  assert.deepEqual(ids(items), ["close", "closeOthers", "closeRight", "closeSaved", "closeAll",
    "copyPath", "copyRelPath", "revealInExplorer", "reveal", "splitRight", "splitDown"]);
  assert.equal(items.find((item) => item.id === "reveal")?.label, "Reveal in Finder");
});

test("a machine's file has no local path and nothing to reveal in the file manager", () => {
  const remote = file("r", { machine: "m1" });
  assert.deepEqual(ids(tabMenuItems({ tab: remote, pane: { tabs: [remote] }, os: "linux" })),
    ["close", "closeOthers", "closeRight", "closeSaved", "closeAll", "copyRelPath", "revealInExplorer", "splitRight", "splitDown"]);
});

test("a close that would remove nothing is offered disabled, as VS Code does", () => {
  const only = { tabs: [file("x", { title: `${UNSAVED_MARK}x` })] };
  const disabled = tabMenuItems({ tab: only.tabs[0], pane: only, os: "linux" }).filter((item) => item.disabled);
  assert.deepEqual(ids(disabled), ["closeOthers", "closeRight", "closeSaved"]);
});

test("groups part the close set, the previews, the paths, the reveals and the splits", () => {
  const groups = tabMenuItems({ tab: pane.tabs[3], pane, os: "windows" }).map((item) => item.group);
  assert.deepEqual(groups, [0, 0, 0, 0, 0, 2, 2, 3, 3, 4, 4]);
});
