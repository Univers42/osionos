/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   local-preview-tab.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The page half of a local preview (ADR 0112 LP10, LP13, LP23): the tab asks the backend for
// openPreview, never open(); a restored preview or an ended token shows the ended line with no
// Load button, and the preview tab's toolbar neither navigates nor hands the URL to a system browser.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { chooseBrowserBackend, webTabIntent, type BrowserBackend, type BrowserState, type DesktopBrowserBridge, type OpenResult } from "@/shared/lib/webTab";
import { createWebBackend } from "@/shared/lib/webTab/webBackend";
import { openRefusalMessage, paneView, startWebTab } from "@/widgets/browser-pane/model/browserPaneView";
import { saveDisabledReason } from "@/widgets/browser-pane/model/saveToPage";
import { EndedNotice } from "@/widgets/browser-pane/ui/BrowserStatus";
import { BrowserToolbar } from "@/widgets/browser-pane/ui/BrowserToolbar";
import { onMessageFrom } from "@/features/machines/ui/DesktopFoldersSection";
import { EDITOR_OPEN_PREVIEW } from "@/features/machines/model/editorFrameProtocol";
import { openPreviewTab } from "@/widgets/workspace-grid";
import { collectPanes, findPane, type WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";

const PREVIEW = "asap-preview://pabcdefghijklm234567nopqrst/site/index.html";
const ENDED = "This preview ended. Open the file again from the Explorer.";
const state = (over: Partial<BrowserState>): BrowserState => ({ tabId: "t", url: PREVIEW, title: "", canGoBack: false, canGoForward: false, loading: false, live: true, problem: null, ...over });
const webTabs = () => collectPanes(useWorkspaceLayout.getState().root).flatMap((pane) => pane.tabs).filter((tab) => tab.kind === "browser");

test("a restored preview tab is ended, never a Load prompt (LP10)", () => {
  assert.equal(paneView({ state: null, url: PREVIEW, requested: false }), "ended");
  assert.equal(paneView({ state: state({ live: false }), url: PREVIEW, requested: false }), "ended");
  assert.equal(paneView({ state: null, url: "https://example.com/", requested: false }), "load");
  assert.equal(paneView({ state: state({}), url: PREVIEW, requested: true }), "page");
});

test("an ended answer is the LP10 sentence", () => {
  assert.equal(openRefusalMessage({ ok: false, reason: "ended" }), ENDED);
});

test("a tab opened for a preview asks openPreview, never open (LP13)", async () => {
  const calls: unknown[] = [];
  const backend: Pick<BrowserBackend, "open" | "search" | "openPreview"> = {
    open: async () => { calls.push("open"); return { ok: false, reason: "refused-scheme" }; },
    search: async () => { calls.push("search"); return { ok: false, reason: "off" }; },
    openPreview: async (tabId, url) => { calls.push(["openPreview", tabId, url]); return { ok: true, url }; },
  };
  assert.deepEqual(await startWebTab(backend, { tabId: "t1", url: PREVIEW }, "preview"), { ok: true, url: PREVIEW });
  assert.deepEqual(calls, [["openPreview", "t1", PREVIEW]]);
  assert.equal(startWebTab(backend, { tabId: "t2", url: PREVIEW }, null), null);
});

const bridge = (extra: Partial<DesktopBrowserBridge>): DesktopBrowserBridge => ({
  open: async () => ({ ok: false, reason: "refused-scheme" }), place: () => undefined, act: () => undefined, close: () => undefined,
  onState: () => () => undefined, onChord: () => () => undefined, ...extra,
});

test("the desktop backend forwards openPreview to main, and a build without it says off", async () => {
  const seen: unknown[] = [];
  const answer: OpenResult = { ok: false, reason: "ended" };
  const backend = chooseBrowserBackend({ osionosDesktop: { browser: bridge({ openPreview: async (tabId, url) => { seen.push([tabId, url]); return answer; } }) } });
  assert.deepEqual(await backend.openPreview("t1", PREVIEW), answer);
  assert.deepEqual(seen, [["t1", PREVIEW]]);
  assert.deepEqual(await chooseBrowserBackend({ osionosDesktop: { browser: bridge({}) } }).openPreview("t1", PREVIEW), { ok: false, reason: "off" });
});

test("a plain browser has no local preview", async () => {
  const web = createWebBackend({ forbiddenOrigins: [], appProtocol: "https:", openWindow: () => undefined });
  assert.deepEqual(await web.openPreview("t1", PREVIEW), { ok: false, reason: "off" });
});

test("a preview is never saved to a page, and says why", () => {
  const target = { tabId: "p", pageId: "page-1", workspaceId: "w", title: "Notes" } as WorkspaceTab;
  assert.match(saveDisabledReason(target, PREVIEW) ?? "", /preview/i);
  assert.equal(saveDisabledReason(target, "https://example.com/"), null);
});

test("the ended notice offers no button: a new token comes only from the Explorer", () => {
  const html = renderToStaticMarkup(React.createElement(EndedNotice));
  assert.match(html, new RegExp(ENDED.replace(/\./g, "\\.")));
  assert.doesNotMatch(html, /<button/);
});

test("a preview toolbar shows the file name read-only and no system-browser button", () => {
  const props = { mode: "desktop" as const, state: null, address: "index.html", addressRef: { current: null }, onSubmit: async () => true, onAct: () => undefined, saveBlocked: "x", onSave: () => undefined };
  const preview = renderToStaticMarkup(React.createElement(BrowserToolbar, { ...props, preview: true }));
  assert.match(preview, /value="index\.html"/);
  assert.match(preview, /readOnly=""|readonly=""/);
  assert.doesNotMatch(preview, /Open in system browser/);
  const plain = renderToStaticMarkup(React.createElement(BrowserToolbar, props));
  assert.match(plain, /Open in system browser/);
  assert.doesNotMatch(plain, /readonly/i);
});

test("a preview opens beside or here, titled by the file name, with the preview intent", () => {
  const before = webTabs().length;
  const panesBefore = collectPanes(useWorkspaceLayout.getState().root).length;
  openPreviewTab(PREVIEW, "index.html", "here");
  assert.equal(collectPanes(useWorkspaceLayout.getState().root).length, panesBefore);
  openPreviewTab(PREVIEW, "report.pdf", "beside");
  assert.equal(collectPanes(useWorkspaceLayout.getState().root).length, panesBefore + 1);
  const added = webTabs().slice(before);
  assert.deepEqual(added.map((tab) => [tab.title, tab.url]), [["index.html", PREVIEW], ["report.pdf", PREVIEW]]);
  for (const tab of added) assert.equal(webTabIntent(tab.tabId), "preview");
});

const PREVIEW_2 = "asap-preview://pzyxwvutsrqponmlkjihgfedcba/doc.pdf";
const activeTabId = () => {
  const layout = useWorkspaceLayout.getState();
  return findPane(layout.root, layout.activePaneId)?.activeTabId;
};

test("a second preview of the same file in the same pane focuses the first, whatever its token", () => {
  const before = webTabs().length;
  openPreviewTab(PREVIEW, "doc.pdf", "here", "filekeyaaaaaaaaaaaaaaaaa");
  const first = activeTabId();
  openPreviewTab(PREVIEW_2, "other.pdf", "here", "filekeybbbbbbbbbbbbbbbbb");
  openPreviewTab(PREVIEW_2, "doc.pdf", "here", "filekeyaaaaaaaaaaaaaaaaa");
  assert.equal(webTabs().length, before + 2);
  assert.equal(activeTabId(), first);
});

test("a preview with no file key, or beside, still opens its own tab", () => {
  const before = webTabs().length;
  openPreviewTab(PREVIEW, "doc.pdf", "here");
  openPreviewTab(PREVIEW, "doc.pdf", "here");
  openPreviewTab(PREVIEW, "doc.pdf", "beside", "filekeyccccccccccccccccc");
  openPreviewTab(PREVIEW, "doc.pdf", "beside", "filekeyccccccccccccccccc");
  assert.equal(webTabs().length, before + 4);
});

test("a preview main minted opens from This computer's frame and from a machine's frame alike (ADR 0113 BF13)", () => {
  const count = () => webTabs().length;
  const before = count();
  onMessageFrom("m1")({ type: EDITOR_OPEN_PREVIEW, url: PREVIEW, title: "cv.pdf", placement: "here" });
  assert.equal(count(), before + 1);
  onMessageFrom(undefined)({ type: EDITOR_OPEN_PREVIEW, url: PREVIEW, title: "index.html", placement: "here" });
  assert.equal(count(), before + 2);
});
