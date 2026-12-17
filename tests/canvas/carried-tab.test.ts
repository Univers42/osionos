// The card that shows where a drag will land names what is carried: a pane's tab, or a sidebar
// page as the tab it will open as. A folder and an unknown id name nothing.

import assert from "node:assert/strict";
import test from "node:test";

const { carriedTab } = await import("@/widgets/workspace-grid/model/carriedTab");

const tab = (id: string) => ({ tabId: id, pageId: `page-${id}`, workspaceId: "ws", kind: "page" as const, title: id });
const panes = [
  { type: "pane" as const, id: "p1", tabs: [tab("a")], activeTabId: "a" },
  { type: "pane" as const, id: "p2", tabs: [tab("b"), tab("c")], activeTabId: "b" },
];
const pages: Record<string, { _id: string; workspaceId: string; title: string; surface?: string }> = {
  notes: { _id: "notes", workspaceId: "ws", title: "Notes" },
  box: { _id: "box", workspaceId: "ws", title: "Box", surface: "folder" },
};
const pageById = (id: string) => pages[id] as never;

test("a tab drag carries that tab, found in whichever pane holds it", () => {
  assert.equal(carriedTab({ kind: "tab", tabId: "c", pageId: null }, panes, pageById)?.title, "c");
  assert.equal(carriedTab({ kind: "tab", tabId: "gone", pageId: null }, panes, pageById), null);
  assert.equal(carriedTab({ kind: "tab", tabId: null, pageId: null }, panes, pageById), null);
});

test("a page drag carries the page as a tab; a folder or an unknown page carries none", () => {
  const notes = carriedTab({ kind: "page", tabId: null, pageId: "notes" }, panes, pageById);
  assert.equal(notes?.title, "Notes");
  assert.equal(notes?.kind, "page");
  assert.equal(carriedTab({ kind: "page", tabId: null, pageId: "box" }, panes, pageById), null);
  assert.equal(carriedTab({ kind: "page", tabId: null, pageId: "nope" }, panes, pageById), null);
  assert.equal(carriedTab({ kind: null, tabId: "a", pageId: "notes" }, panes, pageById), null);
});
