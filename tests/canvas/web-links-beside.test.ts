/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   web-links-beside.test.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// "Open web links in a web tab beside the page" (ADR 0111): off by default and then nothing
// changes; on, a plain click on an http(s) link in page content opens beside the page, in the
// web tab already there when there is one; a modified or middle click keeps opening a window.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";

import { useUIStore } from "../../src/shared/config/uiStore.ts";
import { webTabIntent } from "../../src/shared/lib/webTab/index.ts";
import { collectPanes, type LayoutNode, type WorkspaceTab } from "../../src/widgets/workspace-grid/model/layoutTree.ts";
import { isPlainClick, openContentLink, openLinkBeside, paneIdOf, type ContentLinkDeps } from "../../src/widgets/workspace-grid/model/openContentLink.ts";
import { useWorkspaceLayout } from "../../src/widgets/workspace-grid/model/workspaceLayout.ts";

const PLAIN = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };
const page = (tabId: string): WorkspaceTab => ({ tabId, pageId: `p-${tabId}`, workspaceId: "ws", kind: "page", title: tabId });
const web = (tabId: string, url = "https://old.example/"): WorkspaceTab => ({ tabId, pageId: `__web__:${tabId}`, workspaceId: "", kind: "browser", title: "Web tab", url });
const paneOf = (id: string, tabs: WorkspaceTab[], active = tabs[0]?.tabId ?? null): LayoutNode => ({ type: "pane", id, tabs, activeTabId: active });
const row = (...children: LayoutNode[]): LayoutNode => ({ type: "split", id: "split-1", direction: "row", children, sizes: children.map(() => 100 / children.length) });
const panes = () => collectPanes(useWorkspaceLayout.getState().root);

function fakeDeps(on: boolean): ContentLinkDeps & { windows: string[]; beside: Array<[string, string | null]> } {
  const windows: string[] = [];
  const beside: Array<[string, string | null]> = [];
  return { windows, beside, besideOn: () => on, openWindow: (url) => { windows.push(url); }, openBeside: (url, paneId) => { beside.push([url, paneId]); } };
}

test("the setting is off by default and is a device-local UI toggle", () => {
  assert.equal(useUIStore.getState().webLinksBeside, false);
  useUIStore.getState().setWebLinksBeside(true);
  assert.equal(useUIStore.getState().webLinksBeside, true);
  useUIStore.getState().setWebLinksBeside(false);
});

test("setting off: every click opens a window, as before", () => {
  const deps = fakeDeps(false);
  assert.equal(openContentLink("https://example.com/", PLAIN, "pane-a", deps), "window");
  assert.deepEqual(deps.windows, ["https://example.com/"]);
  assert.deepEqual(deps.beside, []);
});

test("setting on: a plain click on an http(s) link opens beside the page's pane", () => {
  const deps = fakeDeps(true);
  assert.equal(openContentLink("https://example.com/a", PLAIN, "pane-a", deps), "beside");
  assert.deepEqual(deps.beside, [["https://example.com/a", "pane-a"]]);
  assert.deepEqual(deps.windows, []);
});

test("setting on: ctrl, cmd, shift, alt and middle clicks keep opening a window", () => {
  for (const click of [{ ...PLAIN, ctrlKey: true }, { ...PLAIN, metaKey: true }, { ...PLAIN, shiftKey: true }, { ...PLAIN, altKey: true }, { ...PLAIN, button: 1 }]) {
    const deps = fakeDeps(true);
    assert.equal(isPlainClick(click), false);
    assert.equal(openContentLink("https://example.com/", click, "pane-a", deps), "window");
    assert.deepEqual(deps.beside, []);
  }
});

test("setting on: a link that is not http(s) never reaches a web tab", () => {
  const deps = fakeDeps(true);
  assert.equal(openContentLink("mailto:a@example.com", PLAIN, "pane-a", deps), "window");
  assert.deepEqual(deps.beside, []);
});

test("the page's pane is read from the clicked element", () => {
  const inside = { closest: (selector: string) => (selector === "[data-osio-pane]" ? { getAttribute: () => "pane-b" } : null) };
  assert.equal(paneIdOf(inside as unknown as Element), "pane-b");
  assert.equal(paneIdOf({ closest: () => null } as unknown as Element), null);
  assert.equal(paneIdOf(null), null);
});

test("beside a page with no web tab next to it: one split, the link loads in it", () => {
  useWorkspaceLayout.setState({ root: paneOf("pane-a", [page("a")]), activePaneId: "pane-a" });
  openLinkBeside("https://example.com/new", "pane-a");
  const all = panes();
  assert.equal(all.length, 2);
  const tab = all[1]?.tabs[0];
  assert.equal(tab?.kind, "browser");
  assert.equal(tab?.url, "https://example.com/new");
  assert.equal(webTabIntent(tab?.tabId ?? ""), "load");
});

test("beside a page that already has a web tab next to it: that tab is reused, no new split", async () => {
  useWorkspaceLayout.setState({ root: row(paneOf("pane-a", [page("a")]), paneOf("pane-b", [web("w1"), page("c")], "c")), activePaneId: "pane-a" });
  const opened: Array<[string, string]> = [];
  openLinkBeside("https://example.com/again", "pane-a", { open: async (tabId, url) => { opened.push([tabId, url]); return { ok: true, url }; } });
  const all = panes();
  assert.equal(all.length, 2);
  assert.equal(all[1]?.tabs.length, 2);
  assert.equal(all[1]?.activeTabId, "w1");
  assert.equal(all[1]?.tabs[0]?.url, "https://example.com/again");
  assert.deepEqual(opened, [["w1", "https://example.com/again"]]);
});
