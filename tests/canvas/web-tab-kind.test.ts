// The web tab as a tab kind (ADR 0110): it opens in the focused pane with an address or a
// search, keeps its url and title across a reload, comes back as an empty web tab when the
// stored url is no longer an address, is never an ActivePage (so never in recents), and its
// view is closed whenever the tab leaves the layout, by any path.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";

import type { BrowserBackend } from "../../src/shared/lib/webTab/index.ts";
import { forgetWebTabIntent, webTabIntent, webTabMode } from "../../src/shared/lib/webTab/index.ts";
import * as workspaceGrid from "../../src/widgets/workspace-grid/index.ts";
import { openWebSearch, openWebTab, openWebTabBeside } from "../../src/widgets/workspace-grid/index.ts";
import { pruneUnrestorableTabs } from "../../src/widgets/workspace-grid/model/layoutSanitize.ts";
import { tabToActivePage } from "../../src/widgets/workspace-grid/model/layoutSync.ts";
import { collectPanes, type LayoutNode, type WorkspaceTab } from "../../src/widgets/workspace-grid/model/layoutTree.ts";
import { removedWebTabIds, watchClosedWebTabs } from "../../src/widgets/workspace-grid/model/webTabActions.ts";
import { useWorkspaceLayout } from "../../src/widgets/workspace-grid/model/workspaceLayout.ts";

const GOOGLE = "https://www.google.com/search?q={query}";
const webTabs = () => collectPanes(useWorkspaceLayout.getState().root).flatMap((pane) => pane.tabs).filter((tab) => tab.kind === "browser");
const lastWebTab = () => webTabs().at(-1) as WorkspaceTab;
const pane = (tabs: WorkspaceTab[]): LayoutNode => ({ type: "pane", id: "pane-a", tabs, activeTabId: tabs[0]?.tabId ?? null });
const browserTab = (tabId: string, url?: string): WorkspaceTab => ({ tabId, pageId: `__web__:${tabId}`, workspaceId: "", kind: "browser", title: "Web tab", ...(url === undefined ? {} : { url }) });

test("an address opens in the focused pane, focused, and loads at once", () => {
  openWebTab("example.com");
  const tab = lastWebTab();
  const state = useWorkspaceLayout.getState();
  const active = collectPanes(state.root).find((candidate) => candidate.id === state.activePaneId);
  assert.equal(tab.url, "https://example.com/");
  assert.equal(tab.title, "example.com");
  assert.equal(active?.activeTabId, tab.tabId);
  assert.equal(webTabIntent(tab.tabId), "load");
});

test("words that are not an address open an empty web tab; searching is openWebSearch's", () => {
  openWebTab("cats and dogs");
  const tab = lastWebTab();
  assert.equal(tab.url, undefined);
  assert.equal(webTabIntent(tab.tabId), "address");
});

test("openWebSearch on the desktop opens a web tab that searches with the template on mount", () => {
  const opened: string[] = [];
  const done = openWebSearch(" cats ", { mode: "desktop", template: GOOGLE, openWindow: (url) => { opened.push(url); } });
  const tab = lastWebTab();
  assert.equal(done, true);
  assert.deepEqual(opened, []);
  assert.equal(tab.url, "https://www.google.com/search?q=cats");
  assert.equal(tab.title, "google.com");
  assert.deepEqual(webTabIntent(tab.tabId), { search: "cats", template: GOOGLE });
});

test("openWebSearch in a plain browser opens a new browser tab with noopener and no web tab", () => {
  const opened: string[] = [];
  const before = webTabs().length;
  const done = openWebSearch("cats", { mode: "web", template: GOOGLE, openWindow: (url, target, features) => { opened.push(`${url} ${target} ${features}`); } });
  assert.equal(done, true);
  assert.deepEqual(opened, ["https://www.google.com/search?q=cats _blank noopener"]);
  assert.equal(webTabs().length, before);
});

test("openWebSearch refuses blank words or an unusable template and opens nothing", () => {
  const opened: string[] = [];
  const before = webTabs().length;
  const openWindow = (url: string) => { opened.push(url); };
  assert.equal(openWebSearch("cats", { mode: "desktop", template: "http://example.com/?q={query}", openWindow }), false);
  assert.equal(openWebSearch("  ", { mode: "web", template: GOOGLE, openWindow }), false);
  assert.deepEqual(opened, []);
  assert.equal(webTabs().length, before);
});

test("openWebTabBeside splits the focused pane and puts an empty web tab after it", () => {
  const panes = collectPanes(useWorkspaceLayout.getState().root).length;
  openWebTabBeside();
  const state = useWorkspaceLayout.getState();
  const tab = lastWebTab();
  assert.equal(collectPanes(state.root).length, panes + 1);
  assert.equal(tab.url, undefined);
  assert.equal(webTabIntent(tab.tabId), "address");
});

test("null opens an empty web tab that focuses its address field", () => {
  openWebTab(null);
  const tab = lastWebTab();
  assert.equal(tab.url, undefined);
  assert.equal(tab.title, "Web tab");
  assert.equal(webTabIntent(tab.tabId), "address");
  forgetWebTabIntent(tab.tabId);
  assert.equal(webTabIntent(tab.tabId), null);
});

test("the same address twice is two web tabs", () => {
  const before = webTabs().length;
  openWebTab("example.org");
  openWebTab("example.org");
  assert.equal(webTabs().length, before + 2);
});

test("the url and title survive the layout's JSON round trip", () => {
  const tab = { ...browserTab("tab-1", "https://example.com/a"), title: "Example" };
  const restored = pruneUnrestorableTabs(JSON.parse(JSON.stringify(pane([tab]))) as LayoutNode, "app.example.org");
  assert.deepEqual(restored.type === "pane" ? restored.tabs : [], [tab]);
});

test("a stored url that is no longer an address comes back as an empty web tab", () => {
  for (const url of ["javascript:alert(1)", "file:///etc/passwd", "not an address", 42 as unknown as string]) {
    const restored = pruneUnrestorableTabs(pane([browserTab("tab-1", url)]), "app.example.org");
    assert.equal(restored.type === "pane" && restored.tabs.length, 1, String(url));
    assert.equal(restored.type === "pane" && "url" in restored.tabs[0], false, String(url));
  }
});

test("a layout whose web tabs are sound keeps its identity", () => {
  const node = pane([browserTab("tab-1", "https://example.com/"), browserTab("tab-2")]);
  assert.equal(pruneUnrestorableTabs(node, "app.example.org"), node);
});

test("a web tab is never an ActivePage, so never in recents", () => {
  assert.equal(tabToActivePage(browserTab("tab-1", "https://example.com/")), null);
});

test("the mode follows the desktop bridge, and only the web tab library exports it", () => {
  assert.equal(webTabMode(), "web");
  assert.equal("webTabMode" in workspaceGrid, false);
});

test("removedWebTabIds names only the web tabs that left", () => {
  const prev = pane([browserTab("tab-1"), browserTab("tab-2"), { ...browserTab("tab-3"), kind: "home" }]);
  const next = pane([browserTab("tab-2")]);
  assert.deepEqual(removedWebTabIds(prev, next), ["tab-1"]);
  assert.deepEqual(removedWebTabIds(prev, prev), []);
});

test("closing a web tab by any path closes its view", () => {
  const closed: string[] = [];
  const backend = { close: (tabId: string) => { closed.push(tabId); } } as unknown as BrowserBackend;
  const stop = watchClosedWebTabs(backend);
  openWebTab("example.net");
  const tab = lastWebTab();
  const owner = collectPanes(useWorkspaceLayout.getState().root).find((candidate) => candidate.tabs.includes(tab));
  useWorkspaceLayout.getState().closeTab(owner?.id ?? "", tab.tabId);
  stop();
  assert.deepEqual(closed, [tab.tabId]);
  assert.equal(webTabIntent(tab.tabId), null);
});
