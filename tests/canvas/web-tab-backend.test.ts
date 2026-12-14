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
