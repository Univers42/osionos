/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   web-tab-save-to-page.test.ts                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// "Save to page" on a web tab (ADR 0111): the target is the page tab beside it that was
// focused last, the link lands as a bookmark at the end of that page, only http(s) is saved,
// and a refused write is reported as refused, never as saved.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";

import type { Block } from "../../src/entities/block/model/types.ts";
import { saveDisabledReason, saveToPage, type SaveDeps } from "../../src/widgets/browser-pane/model/saveToPage.ts";
import type { LayoutNode, WorkspaceTab } from "../../src/widgets/workspace-grid/model/layoutTree.ts";
import { ensurePageFocusWatch, neighbourPageTab, notePageFocus, recentPageTabIds } from "../../src/widgets/workspace-grid/model/webTabNeighbours.ts";
import { useWorkspaceLayout } from "../../src/widgets/workspace-grid/model/workspaceLayout.ts";

const page = (tabId: string, pageId = `p-${tabId}`): WorkspaceTab => ({ tabId, pageId, workspaceId: "ws", kind: "page", title: `Page ${tabId}` });
const web = (tabId: string): WorkspaceTab => ({ tabId, pageId: `__web__:${tabId}`, workspaceId: "", kind: "browser", title: "Web tab", url: "https://example.com/" });
const paneOf = (id: string, tabs: WorkspaceTab[], active = tabs[0]?.tabId ?? null): LayoutNode => ({ type: "pane", id, tabs, activeTabId: active });
const row = (...children: LayoutNode[]): LayoutNode => ({ type: "split", id: "split-1", direction: "row", children, sizes: children.map(() => 100 / children.length) } as LayoutNode);

test("no page beside the web tab: nothing to save to", () => {
  assert.equal(neighbourPageTab(paneOf("w", [web("w1"), page("a")], "w1"), "w", []), null);
  assert.equal(neighbourPageTab(row(paneOf("w", [web("w1")]), paneOf("x", [web("w2")])), "w", []), null);
});

test("the page tab focused last wins over layout order; unfocused ones keep left-to-right", () => {
  const root = row(paneOf("l", [page("a")]), paneOf("w", [web("w1")]), paneOf("r", [page("b")]));
  assert.equal(neighbourPageTab(root, "w", [])?.tabId, "a");
  assert.equal(neighbourPageTab(root, "w", ["b", "a"])?.tabId, "b");
  assert.equal(neighbourPageTab(root, "w", ["gone", "a"])?.tabId, "a");
});

test("only a pane's shown tab counts: a page hidden behind another tab is not beside", () => {
  const root = row(paneOf("l", [page("a"), web("w2")], "w2"), paneOf("w", [web("w1")]));
  assert.equal(neighbourPageTab(root, "w", ["a"]), null);
});

test("focus order is most recent first, without repeats, and bounded", () => {
  let recent: readonly string[] = [];
  for (const id of ["a", "b", "a"]) recent = notePageFocus(recent, id);
  assert.deepEqual(recent, ["a", "b"]);
  for (let index = 0; index < 40; index += 1) recent = notePageFocus(recent, `t${index}`);
  assert.ok(recent.length <= 16);
  assert.equal(recent[0], "t39");
});

test("the watch records the page tab the user focuses, not a web tab", () => {
  useWorkspaceLayout.setState({ root: row(paneOf("l", [page("a")]), paneOf("w", [web("w1")]), paneOf("r", [page("b")])), activePaneId: "l" });
  ensurePageFocusWatch();
  useWorkspaceLayout.getState().setActivePane("r");
  useWorkspaceLayout.getState().setActivePane("w");
  assert.equal(recentPageTabIds()[0], "b");
});

function fakeDeps(editable = true): SaveDeps & { inserted: Array<{ pageId: string; after: string; block: Block }>; notes: Array<{ kind: string; title: string }> } {
  const inserted: Array<{ pageId: string; after: string; block: Block }> = [];
  const notes: Array<{ kind: string; title: string }> = [];
  return {
    inserted,
    notes,
    lastBlockId: () => "last-block",
    insertBlock: (pageId, after, block) => { if (editable) inserted.push({ pageId, after, block }); },
    hasBlock: (_pageId, blockId) => inserted.some((entry) => entry.block.id === blockId),
    notify: (kind, title) => { notes.push({ kind, title }); },
    now: () => new Date("2026-12-14T10:00:00.000Z"),
  };
}

test("saving appends a bookmark of the site after the page's last block and says so", () => {
  const deps = fakeDeps();
  assert.equal(saveToPage({ pageId: "p1", title: "Notes" }, { url: "https://example.com/a", title: "Example A" }, deps), true);
  const [entry] = deps.inserted;
  assert.equal(entry?.pageId, "p1");
  assert.equal(entry?.after, "last-block");
  assert.equal(entry?.block.type, "bookmark");
  assert.equal(entry?.block.content, "https://example.com/a");
  assert.equal(entry?.block.embed?.title, "Example A");
  assert.equal(entry?.block.embed?.siteName, "example.com");
  assert.deepEqual(deps.notes, [{ kind: "success", title: "Saved to Notes" }]);
});

test("only http and https are saved", () => {
  for (const url of ["javascript:alert(1)", "file:///etc/passwd", "about:blank", ""]) {
    const deps = fakeDeps();
    assert.equal(saveToPage({ pageId: "p1", title: "Notes" }, { url, title: "x" }, deps), false);
    assert.equal(deps.inserted.length, 0);
  }
});

test("a page that refuses the write is reported as refused, not saved", () => {
  const deps = fakeDeps(false);
  assert.equal(saveToPage({ pageId: "p1", title: "Notes" }, { url: "https://example.com/", title: "" }, deps), false);
  assert.equal(deps.notes[0]?.kind, "error");
});

test("the button says why it is off", () => {
  assert.match(saveDisabledReason(null, "https://example.com/") ?? "", /Open a page beside/);
  assert.match(saveDisabledReason(page("a"), "") ?? "", /http/);
  assert.equal(saveDisabledReason(page("a"), "https://example.com/"), null);
});
