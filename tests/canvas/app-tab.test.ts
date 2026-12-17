// An app's own tab (ruling apps-os AO24, AO28, AO30, AO35): it is opened by the app's id and
// never by an address, a restored one waits for a click, and the pictures the desktop sends of
// hidden apps are kept three at a time.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { PAUSED_LABEL, appTabsAvailable, chooseBrowserBackend, createSnapshotStore, createWebBackend, isBrowserPaused, watchBrowserState, webTabIntent, type BrowserBackend, type BrowserState, type DesktopBrowserBridge, type SnapshotDeps } from "@/shared/lib/webTab";
import type { PageEntry } from "@/entities/page";
import { AppTile } from "@/widgets/apps-desktop/ui/AppTile";
import { appChromeLabel, openRefusalMessage, paneView, problemMessage, startWebTab } from "@/widgets/browser-pane/model/browserPaneView";
import { wantsBackground } from "@/widgets/apps-desktop/model/openPrivateApp";
import { DiscardedApp } from "@/widgets/browser-pane/ui/BrowserStatus";
import { BrowserToolbar } from "@/widgets/browser-pane/ui/BrowserToolbar";
import { NativePageSlot } from "@/widgets/browser-pane/ui/NativePageSlot";
import { useWorkspaceLayout } from "@/widgets/workspace-grid";
import { collectPanes } from "@/widgets/workspace-grid/model/layoutTree";
import { TabButton } from "@/widgets/workspace-grid/ui/TabButton";
import { tellAppRemoved } from "@/features/marketplace/model/appRemoved";
import { appTabId, openAppTab } from "@/widgets/workspace-grid/model/webTabActions";

const APP = "00000000-0000-4000-8000-000000000001";

function recording(calls: string[]): Pick<BrowserBackend, "open" | "search" | "openPreview" | "openApp"> {
  const ok = async () => ({ ok: true as const, url: "http://192.168.1.5:3000/" });
  return {
    open: (tabId, text) => { calls.push(`open ${tabId} ${text}`); return ok(); },
    search: (tabId) => { calls.push(`search ${tabId}`); return ok(); },
    openPreview: (tabId) => { calls.push(`preview ${tabId}`); return ok(); },
    openApp: (tabId, appId) => { calls.push(`app ${tabId} ${appId}`); return ok(); },
  };
}

function bridge(extra: Partial<DesktopBrowserBridge> = {}): DesktopBrowserBridge {
  return {
    open: async () => ({ ok: true, url: "https://desk.example/" }),
    place: () => undefined, act: () => undefined, close: () => undefined,
    onState: () => () => undefined, onChord: () => () => undefined,
    ...extra,
  };
}

test("AO35: an app's tab is opened by the app's id; its stored address is never handed to open", () => {
  const calls: string[] = [];
  const tab = { tabId: appTabId(APP), url: "http://192.168.1.5:3000/", appId: APP };
  assert.notEqual(startWebTab(recording(calls), tab, "load"), null);
  assert.deepEqual(calls, [`app app-${APP} ${APP}`]);
  for (const intent of ["preview", "live-preview", "address", { search: "x", template: "https://s.example/?q={query}" }] as const) {
    assert.equal(startWebTab(recording(calls), tab, intent), null, JSON.stringify(intent));
  }
  assert.equal(calls.length, 1);
});

test("AO24: an app's tab restored from storage opens nothing and shows Load", () => {
  const calls: string[] = [];
  const tab = { tabId: appTabId(APP), url: "http://192.168.1.5:3000/", appId: APP };
  assert.equal(startWebTab(recording(calls), tab, null), null);
  assert.deepEqual(calls, []);
  assert.equal(paneView({ state: null, url: tab.url, requested: false }), "load");
});

test("only a desktop that keeps apps opens them in a view of their own", async () => {
  assert.equal(appTabsAvailable({}), false);
  assert.equal(appTabsAvailable({ osionosDesktop: { browser: bridge() } }), false, "a desktop from before app views");
  const seen: string[] = [];
  const scope = { osionosDesktop: { browser: bridge({ openApp: async (tabId, appId) => { seen.push(`${tabId} ${appId}`); return { ok: false, reason: "gone" }; } }) } };
  assert.equal(appTabsAvailable(scope), true);
  assert.deepEqual(await chooseBrowserBackend(scope).openApp("t1", APP), { ok: false, reason: "gone" });
  assert.deepEqual(seen, [`t1 ${APP}`]);
  assert.deepEqual(await chooseBrowserBackend({ osionosDesktop: { browser: bridge() } }).openApp("t1", APP), { ok: false, reason: "off" });
  const web = createWebBackend({ forbiddenOrigins: [], appProtocol: "https:", openWindow: () => undefined });
  assert.deepEqual(await web.openApp("t1", APP), { ok: false, reason: "off" });
  assert.equal(openRefusalMessage({ ok: false, reason: "gone" }), "This app has no address any more.");
});

test("opening an app twice focuses its one tab", () => {
  const app = { appId: APP, title: "CRM", url: "http://192.168.1.5:3000/" };
  openAppTab(app);
  const tabs = () => collectPanes(useWorkspaceLayout.getState().root).flatMap((pane) => pane.tabs).filter((tab) => tab.appId === APP);
  assert.deepEqual(tabs().map((tab) => [tab.tabId, tab.kind, tab.title, tab.url]), [[`app-${APP}`, "browser", "CRM", app.url]]);
  assert.equal(webTabIntent(appTabId(APP)), "load");
  openAppTab(app);
  assert.equal(tabs().length, 1);
  assert.match(appTabId(APP), /^[A-Za-z0-9_.:-]{1,128}$/u, "an id main accepts");
});

test("OR7: an app opened again from a changed web address keeps its one tab, whose home becomes the new address", () => {
  const appId = "program-0123456789ab";
  const first = "https://old.mail.example";
  const moved = "https://mail.example";
  openAppTab({ appId, title: "Mail", url: first, homeOrigin: first });
  openAppTab({ appId, title: "Mail", url: moved, homeOrigin: moved });
  const tabs = collectPanes(useWorkspaceLayout.getState().root).flatMap((pane) => pane.tabs).filter((tab) => tab.appId === appId);
  assert.equal(tabs.length, 1);
  assert.equal(tabs[0].homeOrigin, moved);
  assert.equal(appChromeLabel(`${moved}/inbox`, tabs[0].homeOrigin ?? "", "Mail"), "Mail", "at its new home the chrome names the app");
});

function store(limit = 3) {
  const log: string[] = [];
  let next = 0;
  let broken = false;
  const deps: SnapshotDeps = {
    createUrl: (bytes) => { next += 1; log.push(`create ${next} ${bytes.byteLength}`); return `blob:${next}`; },
    revokeUrl: (url) => { log.push(`revoke ${url}`); },
    decode: async () => { if (broken) throw new Error("not a picture"); },
  };
  return { snapshots: createSnapshotStore(deps, limit), log, breakNext: () => { broken = true; } };
}

test("AO30: three pictures are kept, each decoded before it is offered, the oldest released first", async () => {
  const { snapshots, log } = store();
  let told = 0;
  snapshots.subscribe(() => { told += 1; });
  for (const tabId of ["a", "b", "c", "d"]) await snapshots.take({ tabId, jpeg: new Uint8Array([255, 216, 1]) });
  assert.deepEqual(["a", "b", "c", "d"].map((tabId) => snapshots.get(tabId)), [null, "blob:2", "blob:3", "blob:4"]);
  assert.equal(log.at(-1), "revoke blob:1");
  await snapshots.take({ tabId: "b", jpeg: new Uint8Array([255, 216, 2]) });
  assert.equal(snapshots.get("b"), "blob:5", "a newer picture of the same tab replaces the old one");
  assert.equal(log.filter((line) => line === "revoke blob:2").length, 1);
  await snapshots.take({ tabId: "e", jpeg: new Uint8Array([255, 216, 3]) });
  assert.equal(snapshots.get("c"), null, "b was pictured again, so c is now the oldest");
  assert.equal(told, 6);
  snapshots.drop("b");
  snapshots.drop("b");
  assert.deepEqual([snapshots.get("b"), told], [null, 7]);
});

test("a message that is not a picture is ignored and leaks no URL", async () => {
  const { snapshots, log, breakNext } = store();
  for (const message of [null, undefined, 7, "x", {}, { tabId: 3, jpeg: new Uint8Array([1]) }, { tabId: "a", jpeg: [255, 216] }, { tabId: "a", jpeg: new Uint8Array(0) }]) await snapshots.take(message);
  assert.deepEqual(log, []);
  breakNext();
  await snapshots.take({ tabId: "a", jpeg: new Uint8Array([0, 1, 2]) });
  assert.deepEqual([snapshots.get("a"), log], [null, ["create 1 3", "revoke blob:1"]]);
});

test("an app's toolbar says where the app is and takes no address", () => {
  const props = { mode: "desktop" as const, state: null, address: "http://192.168.1.5:3000/", addressRef: { current: null }, onSubmit: async () => true, onAct: () => undefined, saveBlocked: null, onSave: () => undefined };
  assert.match(renderToStaticMarkup(React.createElement(BrowserToolbar, { ...props, fixed: true })), /<input[^>]*readOnly=""[^>]*value="http:\/\/192\.168\.1\.5:3000\/"|<input[^>]*value="http:\/\/192\.168\.1\.5:3000\/"[^>]*readOnly=""/u);
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(BrowserToolbar, props)), /readOnly/u);
});

test("a discarded app shows its last picture, or its name, and says it is opening", () => {
  const pictured = renderToStaticMarkup(React.createElement(DiscardedApp, { title: "CRM", picture: "blob:1", onSeen: () => undefined }));
  assert.match(pictured, /role="status"/u);
  assert.match(pictured, /aria-label="Opening CRM"/u);
  assert.match(pictured, /<img[^>]*src="blob:1"[^>]*alt=""/u);
  const named = renderToStaticMarkup(React.createElement(DiscardedApp, { title: "CRM", picture: null, onSeen: () => undefined }));
  assert.match(named, /Opening CRM…/u);
  assert.doesNotMatch(named, /<img/u);
});

test("the slot of an app's view shows the app's picture while the view is taken away", () => {
  const backend = { place: () => undefined, act: () => undefined };
  assert.match(renderToStaticMarkup(React.createElement(NativePageSlot, { tabId: "t1", title: "CRM", backend, picture: "blob:1" })), /background-image:url\(&quot;blob:1&quot;\)/u);
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(NativePageSlot, { tabId: "t1", title: "CRM", backend })), /background-image/u);
});

test("AO37: a frozen app's tab says Paused, no updates, and only that tab's readers are woken", () => {
  let report: (state: BrowserState) => void = () => undefined;
  const backend = chooseBrowserBackend({ osionosDesktop: { browser: bridge({ onState: (listener) => { report = listener; return () => undefined; } }) } });
  const tabId = appTabId(APP);
  const woken: string[] = [];
  const stop = watchBrowserState(tabId, () => woken.push("app"));
  const stopOther = watchBrowserState("tab-other", () => woken.push("other"));
  const state: BrowserState = { tabId, url: "http://192.168.1.5:3000/", title: "CRM", loading: false, canGoBack: false, canGoForward: false, live: true, problem: null };
  const tab = { tabId, pageId: `__web__:${tabId}`, workspaceId: "", kind: "browser" as const, title: "CRM", appId: APP };
  const strip = () => renderToStaticMarkup(React.createElement(TabButton, { tab, paneId: "pane", active: false, onSelect: () => undefined, onClose: () => undefined }));

  report(state);
  assert.equal(isBrowserPaused(tabId), false);
  assert.ok(!strip().includes(PAUSED_LABEL), "a running app's tab says nothing");

  report({ ...state, paused: true });
  assert.equal(isBrowserPaused(tabId), true);
  assert.ok(strip().includes(`title="CRM: ${PAUSED_LABEL}"`));
  assert.ok(strip().includes(`<span class="sr-only">${PAUSED_LABEL}</span>`));

  backend.close(tabId);
  assert.equal(isBrowserPaused(tabId), false, "a closed tab is not paused");
  assert.deepEqual(woken, ["app", "app", "app"]);

  stop();
  stopOther();
  report({ ...state, paused: true });
  assert.deepEqual(woken, ["app", "app", "app"], "a reader that left is not called");

  const prop = (key: string, value: unknown) => ({ key, label: key, type: "text", value });
  const app = { _id: APP, title: "CRM", properties: [prop("custom", true), prop("launchUrl", "https://crm.example/")] } as unknown as PageEntry;
  const tile = renderToStaticMarkup(React.createElement(AppTile, { app, shelf: "private", onDetails: () => undefined }));
  assert.ok(tile.includes(`title="CRM: ${PAUSED_LABEL}"`), "the tile says so too");
  backend.close(tabId);
});

test("an app whose address moved says so, in words of its own", () => {
  const plain = problemMessage({ kind: "blocked", detail: "" });
  assert.match(problemMessage({ kind: "blocked", detail: "address-changed" }), /no longer answers from where it was added/);
  assert.equal(problemMessage({ kind: "blocked", detail: "private-address" }), plain);
  assert.equal(problemMessage({ kind: "blocked", detail: "toString" }), plain, "a detail is never read as a property of the table itself");
  assert.equal(problemMessage({ kind: "failed", detail: "address-changed" }), problemMessage({ kind: "failed", detail: "" }));
});

test("an app opened in the background joins the strip, starts loading, and takes neither the pane nor a second load", () => {
  const opened: string[] = [];
  const backend = { openApp: async (tabId: string, appId: string) => { opened.push(`${tabId} ${appId}`); return { ok: true as const, url: "http://192.168.1.5:3000/" }; } };
  const other = "00000000-0000-4000-8000-0000000000b2";
  const app = { appId: other, title: "Wiki", url: "http://192.168.1.5:3000/" };
  const panes = () => collectPanes(useWorkspaceLayout.getState().root);
  const pane = () => panes().find((candidate) => candidate.tabs.some((tab) => tab.appId === other));
  const activeBefore = panes().map((candidate) => candidate.activeTabId);
  openAppTab(app, { background: true, backend });
  assert.equal(pane()?.tabs.filter((tab) => tab.appId === other).length, 1);
  assert.deepEqual(panes().map((candidate) => candidate.activeTabId), activeBefore, "no pane changed its tab");
  assert.deepEqual(opened, [`${appTabId(other)} ${other}`], "the desktop is asked once, by id");
  assert.equal(webTabIntent(appTabId(other)), null, "its pane will not load it a second time when it is first drawn");
  openAppTab(app, { background: true, backend });
  assert.equal(opened.length, 1, "an app already in the strip is left alone");
  openAppTab(app, { backend });
  assert.equal(pane()?.activeTabId, appTabId(other), "a plain click brings it forward");
  assert.equal(opened.length, 1);
});

test("a removed app's tab goes with it, and only its own", () => {
  const tabs = () => collectPanes(useWorkspaceLayout.getState().root).flatMap((pane) => pane.tabs).map((tab) => tab.appId).filter(Boolean);
  const [gone, kept] = ["00000000-0000-4000-8000-0000000000c3", "00000000-0000-4000-8000-0000000000c4"];
  const backend = { openApp: async () => ({ ok: true as const, url: "http://192.168.1.5:3000/" }) };
  for (const appId of [gone, kept]) openAppTab({ appId, title: appId, url: "http://192.168.1.5:3000/" }, { background: true, backend });
  const before = tabs();
  assert.ok(before.includes(gone) && before.includes(kept));
  tellAppRemoved("00000000-0000-4000-8000-0000000000ff");
  assert.deepEqual(tabs(), before, "an app with no tab closes nothing");
  tellAppRemoved(gone);
  assert.deepEqual(tabs(), before.filter((appId) => appId !== gone));
});

test("a middle click or a click with Ctrl or Cmd asks for the background; a plain click does not", () => {
  const click = { preventDefault: () => undefined };
  assert.equal(wantsBackground(click), false);
  assert.equal(wantsBackground({ ...click, button: 0, ctrlKey: false, metaKey: false }), false);
  for (const held of [{ button: 1 }, { ctrlKey: true }, { metaKey: true }]) assert.equal(wantsBackground({ ...click, ...held }), true, JSON.stringify(held));
});
