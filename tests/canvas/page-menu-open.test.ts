// ADR 0129: main's page menu asks the app for a new tab or a search. A link opens beside its page
// in the background through main's own grant (WM1), never through the owner's open; the message is
// unchecked until readMenuOpenEvent.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";

import { webTabIntent } from "@/shared/lib/webTab";
import { useWorkspaceLayout } from "@/widgets/workspace-grid";
import { collectPanes } from "@/widgets/workspace-grid/model/layoutTree";
import { openWebTab, readMenuOpenEvent, routeMenuOpen } from "@/widgets/workspace-grid/model/webTabActions";

const LINK = "https://other.example/doc.pdf";
const panes = () => collectPanes(useWorkspaceLayout.getState().root);
const tabWith = (url: string) => panes().flatMap((pane) => pane.tabs).find((tab) => tab.url === url);

test("readMenuOpenEvent takes a link or a search from a named tab, and nothing else", () => {
  assert.deepEqual(readMenuOpenEvent({ fromTabId: "t1", url: LINK }), { fromTabId: "t1", url: LINK });
  assert.deepEqual(readMenuOpenEvent({ fromTabId: "t1", search: "two words" }), { fromTabId: "t1", search: "two words" });
  for (const bad of [null, "x", {}, { url: LINK }, { fromTabId: 1, url: LINK }, { fromTabId: "t1", url: LINK, search: "x" }, { fromTabId: "t1", url: "" }, { fromTabId: "t1", search: "a".repeat(8193) }]) {
    assert.equal(readMenuOpenEvent(bad), null, JSON.stringify(bad));
  }
});

test("a link opens in the background beside its page, through openLink and with no intent", async () => {
  openWebTab("https://example.com/");
  const source = tabWith("https://example.com/");
  assert.ok(source);
  const sourcePane = panes().find((pane) => pane.tabs.some((tab) => tab.tabId === source.tabId));
  const activeBefore = panes().map((pane) => pane.activeTabId);
  const asked: string[][] = [];
  routeMenuOpen({ fromTabId: source.tabId, url: LINK }, { openLink: async (tabId, fromTabId, url) => { asked.push([tabId, fromTabId, url]); return { ok: true, url }; } });
  const opened = tabWith(LINK);
  assert.ok(opened);
  assert.equal(opened.title, "other.example");
  assert.ok(sourcePane?.id && panes().find((pane) => pane.id === sourcePane.id)?.tabs.some((tab) => tab.tabId === opened.tabId), "beside its page");
  assert.deepEqual(panes().map((pane) => pane.activeTabId), activeBefore, "in the background");
  assert.deepEqual(asked, [[opened.tabId, source.tabId, LINK]]);
  assert.equal(webTabIntent(opened.tabId), null, "drawn later, it does not open the link a second time");
});

test("an older desktop with no openLink opens no tab, and a bad message changes nothing", () => {
  const before = JSON.stringify(useWorkspaceLayout.getState().root);
  routeMenuOpen({ fromTabId: "t1", url: "https://older.example/" }, {});
  routeMenuOpen({ fromTabId: "t1", url: 42 }, { openLink: async () => { throw new Error("never asked"); } });
  assert.equal(JSON.stringify(useWorkspaceLayout.getState().root), before);
});

test("a search of the selected words opens the owner's engine", () => {
  const opened: string[] = [];
  const previous = globalThis.open;
  globalThis.open = ((url: string) => { opened.push(url); return null; }) as typeof globalThis.open;
  try {
    routeMenuOpen({ fromTabId: "t1", search: "liquid glass" });
  } finally {
    globalThis.open = previous;
  }
  assert.equal(opened.length, 1);
  assert.match(opened[0], /liquid(%20|\+)glass/u);
});
