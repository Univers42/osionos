/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-preview-shell.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The app half of the live preview (ruling html-live-preview HL4, HL11, HL12): a live tab asks main
// for a live preview, main's Show Source / Reveal on the page reaches the frame that lists the file
// by the key the app holds, and an HTML file tab and a preview tab offer the preview items.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";

import { chooseBrowserBackend, onPreviewFile, webTabIntent, type BrowserBackend, type DesktopBrowserBridge, type OpenResult } from "@/shared/lib/webTab";
import { startWebTab } from "@/widgets/browser-pane/model/browserPaneView";
import { onMessageFrom } from "@/features/machines/ui/DesktopFoldersSection";
import { onMessageOn } from "@/features/machines/ui/DesktopFileTab";
import { EDITOR_OPEN_PREVIEW, EDITOR_PREVIEW_ACT, type AppToEditor } from "@/features/machines/model/editorFrameProtocol";
import { fileTabFrames, folderFrames } from "@/features/machines/model/frameMailboxes";
import { openPreviewTab } from "@/widgets/workspace-grid";
import { collectPanes, findPane, type WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";
import { previewFileOf, readPreviewFileEvent, routePreviewFile } from "@/widgets/workspace-grid/model/previewSource";
import { runTabMenuItem } from "@/widgets/workspace-grid/model/runTabMenu";
import { tabMenuItems } from "@/widgets/workspace-grid/model/tabMenu";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";

// The Explorer opens before a frame is asked (HL11); its focus waits on a frame this test never draws.
globalThis.requestAnimationFrame ??= (() => 0) as typeof requestAnimationFrame;

const URL_A = "asap-preview://pabcdefghijklm234567nopqrst/site/index.html";
const KEY = "filekeyaaaaaaaaaaaaaaaaa";
const webTabs = () => collectPanes(useWorkspaceLayout.getState().root).flatMap((pane) => pane.tabs).filter((tab) => tab.kind === "browser");
const newest = () => webTabs().at(-1) as WorkspaceTab;
const activeTabId = () => {
  const layout = useWorkspaceLayout.getState();
  return findPane(layout.root, layout.activePaneId)?.activeTabId;
};
const bridge = (extra: Partial<DesktopBrowserBridge>): DesktopBrowserBridge => ({
  open: async () => ({ ok: false, reason: "refused-scheme" }), place: () => undefined, act: () => undefined, close: () => undefined,
  onState: () => () => undefined, onChord: () => () => undefined, ...extra,
});
const sink = (mailbox: typeof folderFrames, name: string) => {
  const got: AppToEditor[] = [];
  return { got, stop: mailbox.register(name, (message) => got.push(message)) };
};

test("a live tab asks main for a live preview; a plain one keeps the two-argument call (HL4)", async () => {
  const calls: unknown[] = [];
  const answer: OpenResult = { ok: true, url: URL_A };
  const backend: Pick<BrowserBackend, "open" | "search" | "openPreview"> = {
    open: async () => answer, search: async () => answer,
    openPreview: async (...args) => { calls.push(args); return answer; },
  };
  await startWebTab(backend, { tabId: "t1", url: URL_A }, "live-preview");
  await startWebTab(backend, { tabId: "t2", url: URL_A }, "preview");
  assert.deepEqual(calls, [["t1", URL_A, { live: true }], ["t2", URL_A]]);
});

test("the desktop backend hands the live option to main", async () => {
  const seen: unknown[] = [];
  const backend = chooseBrowserBackend({ osionosDesktop: { browser: bridge({ openPreview: async (...args) => { seen.push(args); return { ok: true, url: URL_A }; } }) } });
  await backend.openPreview("t1", URL_A, { live: true });
  assert.deepEqual(seen, [["t1", URL_A, { live: true }]]);
});

test("onPreviewFile listens through the bridge, and a build without it listens to nothing", () => {
  const scope = globalThis as { osionosDesktop?: { browser?: DesktopBrowserBridge } };
  const listeners: unknown[] = [];
  scope.osionosDesktop = { browser: bridge({ onPreviewFile: (listener) => { listeners.push(listener); return () => undefined; } }) };
  const stop = onPreviewFile(() => undefined);
  assert.equal(listeners.length, 1);
  stop();
  scope.osionosDesktop = { browser: bridge({}) };
  assert.doesNotThrow(() => onPreviewFile(() => undefined)());
  delete scope.osionosDesktop;
});

test("a live preview opens with the live intent, and 'here' reuses a tab only of the same liveness", () => {
  const before = webTabs().length;
  openPreviewTab(URL_A, "index.html", "here", KEY, { live: true });
  const live = activeTabId();
  assert.equal(webTabIntent(newest().tabId), "live-preview");
  openPreviewTab(URL_A, "index.html", "here", KEY);
  assert.notEqual(activeTabId(), live);
  assert.equal(webTabIntent(newest().tabId), "preview");
  openPreviewTab(URL_A, "index.html", "here", KEY, { live: true });
  assert.equal(activeTabId(), live);
  assert.equal(webTabs().length, before + 2);
});

test("a preview event from main is read only with a known action and a plain relative path (HL11)", () => {
  assert.deepEqual(readPreviewFileEvent({ tabId: "t", rel: "site/a.css", action: "source" }), { tabId: "t", rel: "site/a.css", action: "source" });
  for (const bad of [null, { tabId: "t", rel: "../x", action: "source" }, { tabId: "t", rel: "a", action: "delete" }, { tabId: 3, rel: "a", action: "reveal" }, { tabId: "t", rel: "", action: "reveal" }])
    assert.equal(readPreviewFileEvent(bad), null);
});

test("Show Source and Reveal go to the frame listing the file, under its machine, by the app's key", () => {
  openPreviewTab(URL_A, "index.html", "beside", KEY, { machine: "m1" });
  const tabId = newest().tabId;
  assert.deepEqual(previewFileOf(tabId), { key: KEY, machine: "m1", live: false });
  const m1 = sink(folderFrames, "m1");
  routePreviewFile({ tabId, rel: "site/index.html", action: "source" });
  routePreviewFile({ tabId: "unknown", rel: "a.html", action: "reveal" });
  routePreviewFile({ tabId, rel: "../up", action: "reveal" });
  m1.stop();
  assert.deepEqual(m1.got, [{ type: EDITOR_PREVIEW_ACT, key: KEY, rel: "site/index.html", action: "source" }]);
});

test("a frame's open-preview carries live and the machine to the tab, from the Explorer and a file tab", () => {
  onMessageFrom("m2")({ type: EDITOR_OPEN_PREVIEW, url: URL_A, title: "index.html", placement: "beside", file: KEY, live: true });
  assert.deepEqual(previewFileOf(newest().tabId), { key: KEY, machine: "m2", live: true });
  const before = webTabs().length;
  onMessageOn(undefined)({ type: EDITOR_OPEN_PREVIEW, url: URL_A, title: "index.html", placement: "beside", file: KEY });
  assert.equal(webTabs().length, before + 1);
  assert.deepEqual(previewFileOf(newest().tabId), { key: KEY, machine: undefined, live: false });
});

const fileTab = (title: string): WorkspaceTab => ({ tabId: `f-${title}`, pageId: `machine-file:${KEY}`, workspaceId: "", kind: "machine-file", title, fileKey: KEY });
const ids = (items: { id: string }[]) => items.map((item) => item.id);

test("an HTML file tab offers both previews in their own group; other files do not", () => {
  const html = fileTab("index.html");
  const items = tabMenuItems({ tab: html, pane: { tabs: [html] }, os: "linux" });
  assert.deepEqual(items.filter((item) => item.group === 1).map((item) => [item.id, item.label]),
    [["openPreview", "Open Preview to the Side"], ["openLivePreview", "Open Live Preview"]]);
  const css = fileTab("site.css");
  assert.ok(!ids(tabMenuItems({ tab: css, pane: { tabs: [css] }, os: "linux" })).includes("openPreview"));
});

test("a preview tab with a known file offers Show Source; an unknown one does not", () => {
  const tab: WorkspaceTab = { tabId: "b", pageId: "__web__:b", workspaceId: "", kind: "browser", url: URL_A };
  assert.ok(ids(tabMenuItems({ tab, pane: { tabs: [tab] }, os: "linux", sourced: true })).includes("showSource"));
  assert.ok(!ids(tabMenuItems({ tab, pane: { tabs: [tab] }, os: "linux" })).includes("showSource"));
  const web = { ...tab, url: "https://example.com/" };
  assert.ok(!ids(tabMenuItems({ tab: web, pane: { tabs: [web] }, os: "linux", sourced: true })).includes("showSource"));
});

test("the tab menu's preview rows ask the file's own frame; Show Source asks the listing frame", () => {
  const html = fileTab("index.html");
  const layout = useWorkspaceLayout.getState();
  layout.openTab(html, layout.activePaneId);
  const frame = sink(fileTabFrames, KEY);
  void runTabMenuItem("openLivePreview", layout.activePaneId, html);
  frame.stop();
  assert.deepEqual(frame.got, [{ type: EDITOR_PREVIEW_ACT, key: KEY, action: "livePreview" }]);
  openPreviewTab(URL_A, "index.html", "beside", KEY);
  const preview = newest();
  const local = sink(folderFrames, "");
  void runTabMenuItem("showSource", useWorkspaceLayout.getState().activePaneId, preview);
  local.stop();
  assert.deepEqual(local.got, [{ type: EDITOR_PREVIEW_ACT, key: KEY, rel: "site/index.html", action: "source" }]);
});
