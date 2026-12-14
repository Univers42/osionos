// The web tab's backend seam (ADR 0109): the desktop's native view when the bridge has a
// `browser`, an iframe otherwise. The iframe never frames the app itself, never tries an
// http page under an https app, and opens the system browser without an opener.
import assert from "node:assert/strict";
import test from "node:test";

import { chooseBrowserBackend, createWebBackend, webTabMode } from "../../src/shared/lib/webTab/index.ts";
import type { BrowserBackend, BrowserState, DesktopBrowserBridge } from "../../src/shared/lib/webTab/index.ts";

const APP = "https://app.example.org";

function fakeBridge(calls: string[]): DesktopBrowserBridge {
  return {
    open: async (tabId, text) => { calls.push(`open ${tabId} ${text}`); return { ok: true, url: "https://desk.example/" }; },
    place: (tabId, rect) => { calls.push(`place ${tabId} ${rect === null ? "null" : rect.width}`); },
    act: (tabId, action) => { calls.push(`act ${tabId} ${action}`); },
    close: (tabId) => { calls.push(`close ${tabId}`); },
    onState: () => () => undefined,
    onChord: () => () => undefined,
    search: async (tabId, template, query) => { calls.push(`search ${tabId} ${template} ${query}`); return { ok: false, reason: "refused-template" }; },
  };
}

function webBackend(protocol = "https:", opened: string[][] = []): BrowserBackend {
  return createWebBackend({ forbiddenOrigins: [APP], appProtocol: protocol, openWindow: (...args) => { opened.push(args); } });
}

async function stateAfterOpen(backend: BrowserBackend, text: string): Promise<BrowserState | undefined> {
  let last: BrowserState | undefined;
  backend.onState((state) => { last = state; });
  await backend.open("tab-1", text);
  return last;
}

test("with the desktop bridge's browser, the mode is desktop and every call reaches the bridge", async () => {
  const calls: string[] = [];
  const scope = { osionosDesktop: { browser: fakeBridge(calls) } };
  assert.equal(webTabMode(scope), "desktop");
  const backend = chooseBrowserBackend(scope);
  assert.deepEqual(await backend.open("tab-1", "example.com"), { ok: true, url: "https://desk.example/" });
  backend.place("tab-1", { x: 0, y: 0, width: 640, height: 480 });
  backend.place("tab-1", null);
  backend.act("tab-1", "reload");
  backend.close("tab-1");
  assert.deepEqual(calls, ["open tab-1 example.com", "place tab-1 640", "place tab-1 null", "act tab-1 reload", "close tab-1"]);
});

test("without a bridge, or with a bridge that has no browser, the mode is web", async () => {
  assert.equal(webTabMode({}), "web");
  assert.equal(webTabMode({ osionosDesktop: {} }), "web");
  const state = await stateAfterOpen(chooseBrowserBackend({}), "https://example.com/");
  assert.equal(state?.url, "https://example.com/");
  assert.equal(state?.canGoBack, false);
  assert.equal(state?.canGoForward, false);
});

test("the web backend refuses what the address rules refuse, with the desktop's reason", async () => {
  assert.deepEqual(await webBackend().open("tab-1", "javascript:alert(1)"), { ok: false, reason: "refused-scheme" });
  assert.deepEqual(await webBackend().open("tab-1", "   "), { ok: false, reason: "not-an-address" });
});

test("the web backend never frames the app's own origin", async () => {
  const state = await stateAfterOpen(webBackend(), `${APP}/settings`);
  assert.deepEqual(state?.problem, { kind: "blocked", detail: "own-origin" });
  assert.equal(state?.live, false);
});

test("the web backend does not try an http page under an https app", async () => {
  const blocked = await stateAfterOpen(webBackend("https:"), "http://example.com/");
  assert.deepEqual(blocked?.problem, { kind: "blocked", detail: "mixed-content" });
  const plain = await stateAfterOpen(webBackend("http:"), "http://example.com/");
  assert.equal(plain?.problem, null);
  assert.equal(plain?.live, true);
});

test("open in system browser is window.open with _blank and noopener", async () => {
  const opened: string[][] = [];
  const backend = webBackend("https:", opened);
  await backend.open("tab-1", "https://example.com/a");
  backend.act("tab-1", "external");
  assert.deepEqual(opened, [["https://example.com/a", "_blank", "noopener"]]);
});

test("reload sends a fresh state, and close forgets the tab", async () => {
  const backend = webBackend();
  const states: BrowserState[] = [];
  backend.onState((state) => { states.push(state); });
  await backend.open("tab-1", "https://example.com/");
  backend.act("tab-1", "reload");
  assert.equal(states.length, 2);
  assert.notEqual(states[0], states[1]);
  backend.close("tab-1");
  backend.act("tab-1", "reload");
  assert.equal(states.length, 2);
});

const ENGINE = "https://search.example.org/find?q={query}";

test("a search reaches the desktop bridge with the template and the words, and its refusal comes back", async () => {
  const calls: string[] = [];
  const backend = chooseBrowserBackend({ osionosDesktop: { browser: fakeBridge(calls) } });
  assert.deepEqual(await backend.search("tab-1", ENGINE, "two words"), { ok: false, reason: "refused-template" });
  assert.deepEqual(calls, [`search tab-1 ${ENGINE} two words`]);
});

test("a desktop bridge from before search fills the template here and opens the address", async () => {
  const calls: string[] = [];
  const { search: _unused, ...older } = fakeBridge(calls);
  const backend = chooseBrowserBackend({ osionosDesktop: { browser: older } });
  await backend.search("tab-1", ENGINE, "a b");
  assert.deepEqual(calls, ["open tab-1 https://search.example.org/find?q=a%20b"]);
  calls.length = 0;
  assert.deepEqual(await backend.search("tab-1", "http://search.example.org/?q={query}", "a"), { ok: false, reason: "refused-template" });
  assert.deepEqual(calls, []);
});

test("the web backend searches by filling the template, and refuses a template that fails BD7", async () => {
  const backend = webBackend();
  assert.deepEqual(await backend.search("tab-1", ENGINE, "x&y"), { ok: true, url: "https://search.example.org/find?q=x%26y" });
  assert.deepEqual(await backend.search("tab-1", "https://10.0.0.1/?q={query}", "x"), { ok: false, reason: "refused-template" });
});
