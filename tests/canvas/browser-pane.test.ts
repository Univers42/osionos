// The web tab pane (ADR 0111): a restored tab loads nothing until Load is pressed (BD14), a view
// the desktop closed asks again (WM2/WM3), the web frame keeps the third-party sandbox, and the
// pane places its native view through the shared slot detector (BD12).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import "./support/memory-local-storage.ts";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { EMBED_REFERRER_POLICY, THIRD_PARTY_SANDBOX } from "@/shared/lib/embed";
import { chooseBrowserBackend, forgetWebTabIntent, lastBrowserState, markWebTabIntent, webTabIntent, type BrowserBackend, type BrowserState, type DesktopBrowserBridge, type OpenResult } from "@/shared/lib/webTab";
import { appChromeLabel, chordAction, openRefusalMessage, paneView, problemMessage, startWebTab, storedTabPatch } from "@/widgets/browser-pane/model/browserPaneView";
import { BrowserPane } from "@/widgets/browser-pane/ui/BrowserPane";
import { InsideAppNotice, LoadPrompt, IsolationNotice, ProblemNotice } from "@/widgets/browser-pane/ui/BrowserStatus";
import { BrowserToolbar } from "@/widgets/browser-pane/ui/BrowserToolbar";
import { WebPageFrame } from "@/widgets/browser-pane/ui/WebPageFrame";
import type { WorkspaceTab } from "@/widgets/workspace-grid";

const URL_A = "https://example.com/";
const tab: WorkspaceTab = { tabId: "tab-1", pageId: "__web__:tab-1", workspaceId: "", kind: "browser", title: "example.com", url: URL_A };
const live = (patch: Partial<BrowserState> = {}): BrowserState => ({
  tabId: "tab-1", url: URL_A, title: "example.com", canGoBack: false, canGoForward: false, loading: false, live: true, problem: null, ...patch,
});
const opener = () => {
  const calls: string[] = [];
  const backend: Pick<BrowserBackend, "open" | "search"> = { search: () => Promise.resolve<OpenResult>({ ok: false, reason: "refused-template" }), open: (tabId, text) => { calls.push(`${tabId} ${text}`); return Promise.resolve<OpenResult>({ ok: true, url: text }); } };
  return { calls, backend };
};
const noop = () => undefined;

test("BD14: a restored web tab shows Load and opens nothing until it is pressed", () => {
  const { calls, backend } = opener();
  assert.equal(startWebTab(backend, tab, null), null);
  assert.deepEqual(calls, []);
  assert.equal(paneView({ state: null, url: URL_A, requested: false }), "load");
  const html = renderToStaticMarkup(React.createElement(BrowserPane, { tab }));
  assert.match(html, /role="status"/);
  assert.match(html, /<button[^>]*>Load example\.com<\/button>/);
  assert.equal(html.includes("<iframe"), false);
});

test("a web tab opened this session with an address loads at once", () => {
  const { calls, backend } = opener();
  assert.notEqual(startWebTab(backend, tab, "load"), null);
  assert.deepEqual(calls, [`tab-1 ${URL_A}`]);
  assert.equal(startWebTab(backend, { tabId: "tab-2" }, "load"), null);
  assert.equal(paneView({ state: null, url: URL_A, requested: true }), "page");
  assert.equal(paneView({ state: null, url: undefined, requested: false }), "blank");
});

test("a web tab opened for a search asks the backend to search, not to open", () => {
  const calls: string[] = [];
  const backend: Pick<BrowserBackend, "open" | "search"> = {
    open: (tabId, text) => { calls.push(`open ${tabId} ${text}`); return Promise.resolve<OpenResult>({ ok: true, url: text }); },
    search: (tabId, template, query) => { calls.push(`search ${tabId} ${template} ${query}`); return Promise.resolve<OpenResult>({ ok: false, reason: "refused-template" }); },
  };
  const template = "https://www.google.com/search?q={query}";
  assert.notEqual(startWebTab(backend, tab, { search: "cats", template }), null);
  assert.deepEqual(calls, [`search tab-1 ${template} cats`]);
});

test("WM2/WM3: a view the desktop closed (live false) shows Load again", () => {
  assert.equal(paneView({ state: live({ live: false }), url: URL_A, requested: true }), "load");
  assert.equal(paneView({ state: live(), url: URL_A, requested: true }), "page");
  const html = renderToStaticMarkup(React.createElement(LoadPrompt, { host: "example.com", onLoad: noop }));
  assert.match(html, /role="status"/);
  assert.match(html, /<button type="button"[^>]*>Load example\.com<\/button>/);
});

test("each problem kind has its line, and only a crash offers reload", () => {
  assert.equal(paneView({ state: live({ live: false, problem: { kind: "failed", detail: "" } }), url: URL_A, requested: true }), "problem");
  assert.equal(problemMessage({ kind: "certificate", detail: "" }), "The site's certificate is not trusted and the app does not accept it.");
  const kinds = ["certificate", "blocked", "failed", "crashed"] as const;
  assert.equal(new Set(kinds.map((kind) => problemMessage({ kind, detail: "" }))).size, kinds.length);
  const render = (kind: (typeof kinds)[number]) => renderToStaticMarkup(React.createElement(ProblemNotice, { problem: { kind, detail: "" }, externalLabel: "Open in system browser", onExternal: noop, onReload: noop }));
  for (const kind of kinds) {
    const html = render(kind);
    assert.match(html, /role="status"/);
    assert.match(html, />Open in system browser<\/button>/);
    assert.equal(html.includes(">Reload</button>"), kind === "crashed", kind);
  }
});

test("the web frame is pinned to the third-party sandbox and referrer policy", () => {
  const html = renderToStaticMarkup(React.createElement(WebPageFrame, { url: URL_A, title: "example.com", onExternal: noop }));
  assert.match(html, new RegExp(`<iframe[^>]* sandbox="${THIRD_PARTY_SANDBOX}"`));
  assert.match(html, new RegExp(`referrerPolicy="${EMBED_REFERRER_POLICY}"`, "i"));
  assert.match(html, /src="https:\/\/example\.com\/"/);
});

test("the toolbar is real buttons with names and a labelled url field; the web has no history", () => {
  const html = renderToStaticMarkup(React.createElement(BrowserToolbar, { mode: "web", state: live({ canGoBack: true }), address: URL_A, addressRef: null, onSubmit: () => Promise.resolve(true), onAct: noop }));
  for (const name of ["Back", "Forward", "Reload", "Open in a new tab"]) assert.match(html, new RegExp(`<button[^>]* aria-label="${name}"`), name);
  assert.match(html, /<button[^>]* aria-label="Back"[^>]* disabled=""/);
  assert.match(html, /<input[^>]* aria-label="Web address"/);
  for (const attr of ['inputMode="url"', 'autoCapitalize="off"', 'spellCheck="false"']) assert.ok(html.includes(attr), attr);
});

test("refusals and chords read as the pane acts on them", () => {
  assert.equal(openRefusalMessage({ ok: true, url: URL_A }), null);
  for (const reason of ["not-an-address", "refused-scheme", "too-long", "off", "refused-template"] as const) assert.ok(openRefusalMessage({ ok: false, reason }));
  assert.equal(chordAction("address"), "address");
  assert.equal(chordAction("close-tab"), "close");
  assert.equal(chordAction("launcher"), "launcher");
  assert.equal(chordAction("print"), null);
});

test("BD12: the pane reuses the shared slot detector and has no hit test of its own", () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]));
  const sources = files(fileURLToPath(new URL("../../src/widgets/browser-pane/", import.meta.url))).map((file) => readFileSync(file, "utf8"));
  assert.ok(sources.some((source) => /import \{[^}]*\bwatchNativeViewSlot\b[^}]*\} from "@\/shared\/lib\/dom\/nativeViewSlot"/.test(source)));
  assert.equal(sources.some((source) => source.includes("elementFromPoint")), false);
});

// A bridge whose state stream the test drives, as main's browser:state does.
function drivenBridge(calls: string[]): { bridge: DesktopBrowserBridge; emit: (state: BrowserState) => void } {
  let listener: (state: BrowserState) => void = noop;
  const bridge: DesktopBrowserBridge = {
    open: (tabId, text) => { calls.push(`open ${tabId}`); return Promise.resolve<OpenResult>({ ok: true, url: text }); },
    place: noop, act: noop, onChord: () => noop,
    close: (tabId) => { calls.push(`close ${tabId}`); },
    onState: (next) => { listener = next; return noop; },
  };
  return { bridge, emit: (state) => listener(state) };
}

test("a web tab mounted again over a view main still holds shows the page, not Load, and opens nothing", () => {
  const calls: string[] = [];
  const { bridge, emit } = drivenBridge(calls);
  const backend = chooseBrowserBackend({ osionosDesktop: { browser: bridge } });
  const moved: WorkspaceTab = { ...tab, tabId: "tab-moved", pageId: "__web__:tab-moved" };
  markWebTabIntent("tab-moved", "load");
  forgetWebTabIntent("tab-moved");
  emit(live({ tabId: "tab-moved" }));
  for (const mount of ["first", "second"]) {
    const html = renderToStaticMarkup(React.createElement(BrowserPane, { tab: moved }));
    assert.equal(/>Load example\.com</.test(html), false, mount);
  }
  // The intent was spent on the first mount, so a later mount has nothing to open.
  assert.equal(startWebTab(backend, moved, webTabIntent("tab-moved")), null);
  assert.deepEqual(calls, []);
  emit(live({ tabId: "tab-moved", live: false }));
  assert.match(renderToStaticMarkup(React.createElement(BrowserPane, { tab: moved })), />Load example\.com</);
  backend.close("tab-moved");
  assert.equal(lastBrowserState("tab-moved"), null);
  assert.deepEqual(calls, ["close tab-moved"]);
});

test("a report with no title yet keeps the stored title; one that matches the tab changes nothing", () => {
  const stored = { tabId: "tab-1", url: URL_A, title: "Example" };
  assert.deepEqual(storedTabPatch(stored, live({ url: "https://example.com/next", title: "" })), { url: "https://example.com/next", title: "Example" });
  assert.deepEqual(storedTabPatch(stored, live({ title: "Example Domain" })), { url: URL_A, title: "Example Domain" });
  assert.equal(storedTabPatch(stored, live({ title: "" })), null);
  assert.equal(storedTabPatch(stored, live({ title: "Example" })), null);
  assert.equal(storedTabPatch(stored, null), null);
});

// A program set to open from its web address (contract item 4): an app tab with a home origin.
const HOME = "https://mail.example.com";
const appTab: WorkspaceTab = { tabId: "app-program-0123456789ab", pageId: "__web__:app-program-0123456789ab", workspaceId: "", kind: "browser", title: "Mail", url: `${HOME}/`, appId: "program-0123456789ab", homeOrigin: HOME };

test("OR7: an app opened from its web address is named at home and shows the origin while away", () => {
  assert.equal(appChromeLabel(`${HOME}/inbox?folder=1`, HOME, "Mail"), "Mail");
  assert.equal(appChromeLabel("https://mail.example.com./inbox", HOME, "Mail"), "Mail");
  assert.equal(appChromeLabel("https://login.idp.example/sso?next=%2F", HOME, "Mail"), "https://login.idp.example");
  assert.equal(appChromeLabel("http://mail.example.com/", HOME, "Mail"), "http://mail.example.com");
  assert.equal(appChromeLabel("https://mail.example.com:8443/", HOME, "Mail"), "https://mail.example.com:8443");
  assert.equal(appChromeLabel(`${HOME}/`, HOME, ""), HOME);
  assert.equal(appChromeLabel("not a url", HOME, "Mail"), "not a url");
  assert.equal(appChromeLabel("", HOME, "Mail"), "Mail", "before the first navigation the app is named");
});

test("OR7: an off-home navigation shows the origin in the app's chrome, and a navigation back home shows the name", () => {
  const { bridge, emit } = drivenBridge([]);
  const backend = chooseBrowserBackend({ osionosDesktop: { browser: bridge } });
  const field = () => /<input[^>]*aria-label="Web address"[^>]*>/u.exec(renderToStaticMarkup(React.createElement(BrowserPane, { tab: appTab })))?.[0] ?? "";
  emit(live({ tabId: appTab.tabId, url: "https://login.idp.example/sso?next=%2F", title: "Sign in" }));
  assert.match(field(), /value="https:\/\/login\.idp\.example"/u);
  emit(live({ tabId: appTab.tabId, url: `${HOME}/inbox`, title: "Inbox (3)" }));
  assert.match(field(), /value="Mail"/u);
  backend.close(appTab.tabId);
  // A web tab and an app tab with no home origin still show the address itself.
  assert.match(renderToStaticMarkup(React.createElement(BrowserPane, { tab })), /value="https:\/\/example\.com\/"/u);
});

test("OR7: the page's title does not rename an app opened from its web address; the address still follows it", () => {
  const stored = { tabId: appTab.tabId, url: `${HOME}/`, title: "Mail", homeOrigin: HOME };
  assert.deepEqual(storedTabPatch(stored, live({ tabId: appTab.tabId, url: "https://login.idp.example/sso", title: "Sign in" })), { url: "https://login.idp.example/sso", title: "Mail" });
  assert.equal(storedTabPatch(stored, live({ tabId: appTab.tabId, url: `${HOME}/`, title: "Inbox (3)" })), null);
});

test("OR12/OR14: an app opened from its web address says what cannot work inside and that a hidden app is paused", () => {
  const line = renderToStaticMarkup(React.createElement(InsideAppNotice));
  for (const words of ["calls", "screen sharing", "downloads", "notifications", "paused", "timers", "sound", "tray icon", "global shortcut", "start-at-login"]) assert.match(line, new RegExp(words, "u"), words);
  assert.match(line, /class="[^"]*text-\[var\(--osio-fg-muted\)\]/u);
  assert.doesNotMatch(line, /\btruncate\b|aria-hidden|sr-only/u, "the whole line wraps in sight: a narrow pane never hides the limits");
  const inPane = renderToStaticMarkup(React.createElement(BrowserPane, { tab: { ...appTab, tabId: "app-program-0000000000aa", pageId: "__web__:app-program-0000000000aa" } }));
  assert.ok(inPane.includes(line), "the app tab carries the line");
  assert.equal(renderToStaticMarkup(React.createElement(BrowserPane, { tab })).includes("screen sharing"), false, "a web tab does not");
  const appWithoutHome = { ...appTab, tabId: "app-0e4b6c1e-3c9a-4a8e-9d3e-111111111111", pageId: "__web__:app-0e4b6c1e-3c9a-4a8e-9d3e-111111111111", appId: "0e4b6c1e-3c9a-4a8e-9d3e-111111111111", homeOrigin: undefined };
  assert.equal(renderToStaticMarkup(React.createElement(BrowserPane, { tab: appWithoutHome })).includes("screen sharing"), false, "a marketplace app tab does not");
});

test("LP23: only an HTML preview carries the isolation line: one line, the full text on hover and to a screen reader", () => {
  const html = renderToStaticMarkup(React.createElement(IsolationNotice, { url: "asap-preview://pabcdefghijklmnopqrstuvwxyz/site/index.HTML" }));
  assert.match(html, /^<p [^>]*title="[^"]*opaque origin[^"]*"/);
  assert.match(html, /class="[^"]*\btruncate\b/);
  assert.match(html, /<span aria-hidden="true">Local preview: [^<]{0,90}<\/span>/);
  assert.match(html, /<span class="sr-only">[^<]*localStorage[^<]*<\/span>/);
  assert.notEqual(renderToStaticMarkup(React.createElement(IsolationNotice, { url: "asap-preview://pabcdefghijklmnopqrstuvwxyz/page.htm" })), "");
  for (const url of ["asap-preview://pabcdefghijklmnopqrstuvwxyz/doc.pdf", "asap-preview://pabcdefghijklmnopqrstuvwxyz/html", "https://example.com/a.html"]) {
    assert.equal(renderToStaticMarkup(React.createElement(IsolationNotice, { url })), "", url);
  }
});
