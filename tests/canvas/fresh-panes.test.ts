/** A pane a split or a drop makes enters once (PaneView data-pane-enter), marked with how it was
 *  made; a pane that already existed does not. */

import assert from "node:assert/strict";
import test from "node:test";

import "./support/memory-local-storage.ts";

const { useWorkspaceLayout } = await import("@/widgets/workspace-grid/model/workspaceLayout");
const { forgetFreshPane, freshPaneKind } = await import("@/widgets/workspace-grid/model/freshPanes");

const tab = (id: string) => ({ tabId: `tab-${id}`, pageId: `page-${id}`, workspaceId: "ws", kind: "page" as const, title: id });

test("splitWith and splitMoveTab mark only the pane they create as fresh", () => {
  const layout = useWorkspaceLayout.getState();
  layout.openTab(tab("a"));
  const first = useWorkspaceLayout.getState().activePaneId;
  layout.openTab(tab("b"), first);

  const split = useWorkspaceLayout.getState().splitWith(first, "row", tab("c"), "after");
  assert.equal(split, useWorkspaceLayout.getState().activePaneId);
  assert.notEqual(split, first);
  assert.equal(freshPaneKind(split), "split");
  assert.equal(freshPaneKind(first), undefined);
  forgetFreshPane(split);
  assert.equal(freshPaneKind(split), undefined);

  const moved = useWorkspaceLayout.getState().splitMoveTab(first, "tab-b", first, "column", "after", "drop");
  assert.equal(moved, useWorkspaceLayout.getState().activePaneId);
  assert.notEqual(moved, first);
  assert.equal(freshPaneKind(moved ?? ""), "drop");
  assert.equal(useWorkspaceLayout.getState().splitMoveTab(first, "tab-gone", first, "row", "after", "drop"), undefined);
});
