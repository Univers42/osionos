// A web tab the desktop closed while it was away loads again when its owner comes back to it, and
// a load that died of the network is asked once more (ruling 2026-12-16, WR-1 to WR-12). The rules
// are plain data here, so they are tested without a DOM or a clock.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import type { BrowserState } from "@/shared/lib/webTab";
import { paneView, retryStep, returnMemory, returnOpens, type RetryMemory, type ReturnMemory } from "@/widgets/browser-pane/model/browserPaneView";
import { LoadPrompt, ReturningNotice } from "@/widgets/browser-pane/ui/BrowserStatus";

const URL_A = "https://example.com/";
const state = (patch: Partial<BrowserState> = {}): BrowserState => ({
  tabId: "t", url: URL_A, title: "", canGoBack: false, canGoForward: false, loading: false, live: true, problem: null, ...patch,
});
const closed = (why: "idle" | "room", wasShown: boolean, n = 1, patch: Partial<BrowserState> = {}) => state({ live: false, retired: { why, wasShown, n }, ...patch });
const NONE: ReturnMemory = { armed: 0, opening: 0 };

test("WR-1: only an idle close, or a close for room of a tab that was off screen, opens again", () => {
  assert.equal(returnOpens(closed("idle", false, 3)), 3);
  assert.equal(returnOpens(closed("room", false, 2)), 2);
  assert.equal(returnOpens(closed("room", true)), 0, "closed on screen: its owner is looking at it");
  assert.equal(returnOpens(state({ live: false })), 0, "main gave no reason");
  assert.equal(returnOpens(state()), 0);
  assert.equal(returnOpens(null), 0, "BD14: a tab restored at launch waits for its button");
});

test("WR-4: a problem keeps its notice and a preview keeps its ended line", () => {
  const failed = closed("idle", false, 1, { problem: { kind: "failed", detail: "ERR_FAILED" } });
  assert.equal(returnOpens(failed), 0);
  assert.equal(paneView({ state: failed, url: URL_A, requested: true }), "problem");
  const preview = closed("idle", false, 1, { url: "asap-preview://0123456789abcdef0123456789abcdef/index.html" });
  assert.equal(returnOpens(preview), 0);
  assert.equal(paneView({ state: preview, url: preview.url, requested: true }), "ended");
  assert.equal(paneView({ state: null, url: URL_A, requested: false }), "load");
});

test("a tab closed while hidden opens once when it is shown, not before and not twice", () => {
  const idle = closed("idle", false, 5);
  let memory = returnMemory(NONE, returnOpens(idle), false);
  assert.deepEqual(memory, { armed: 5, opening: 0 });
  assert.equal(returnMemory(memory, 5, false), memory, "still hidden: nothing changes");
  memory = returnMemory(memory, 5, true);
  assert.deepEqual(memory, { armed: 0, opening: 5 });
  assert.equal(returnMemory(memory, 5, true), memory, "the same close is never opened twice");
  assert.equal(returnMemory(memory, returnOpens(state()), true).opening, 0, "the page is back");
});

test("covering then uncovering a retired visible tab does not open it", () => {
  // The tab stays the shown one the whole time: a menu over its box is not the owner leaving.
  const onScreen = closed("room", true);
  let memory = NONE;
  for (const shown of [true, true, true]) memory = returnMemory(memory, returnOpens(onScreen), shown);
  assert.equal(memory.opening, 0);
  // Closed for idleness under a dialog left open: shown all along, so it waits for its button.
  assert.equal(returnMemory(NONE, returnOpens(closed("idle", false)), true).opening, 0);
  // Its owner switches away and back: that is a return.
  memory = returnMemory(returnMemory(NONE, 1, false), 1, true);
  assert.equal(memory.opening, 1);
});

test("WR-2: four web tabs on screen in split panes never open each other in a loop", () => {
  // A small main: at most 3 live views, the least recently shown goes for room (wasShown true here).
  const live = ["a", "b", "c"];
  const states = new Map<string, BrowserState>([["d", closed("room", true)]]);
  const memories = new Map<string, ReturnMemory>();
  let opens = 0;
  const openTab = (id: string) => {
    opens += 1;
    const out = live.shift()!;
    const n = (states.get(out)?.retired?.n ?? 0) + 1;
    states.set(out, closed("room", true, n));
    live.push(id);
    states.set(id, state());
  };
  for (let turn = 0; turn < 20; turn += 1) {
    for (const id of ["a", "b", "c", "d"]) {
      const next = returnMemory(memories.get(id) ?? NONE, returnOpens(states.get(id) ?? state()), true);
      if (next.opening && next.opening !== memories.get(id)?.opening) openTab(id);
      memories.set(id, next);
    }
  }
  assert.equal(opens, 0, "focus moving between visible panes opens nothing by itself");
  openTab("d");
  assert.equal(returnOpens(states.get("a")!), 0, "the one that made room keeps its Load button");
});

test("WR-5: the returning line is a status, and Load stays the way out", () => {
  const html = renderToStaticMarkup(React.createElement(ReturningNotice, { host: "example.com" }));
  assert.match(html, /role="status"/);
  assert.match(html, /Loading example\.com/);
  assert.match(renderToStaticMarkup(React.createElement(LoadPrompt, { host: "example.com", onLoad: () => undefined })), /<button type="button"[^>]*>Load example\.com<\/button>/);
});

const failed = (patch: Partial<BrowserState> = {}, retryable = true) => state({ problem: { kind: "failed", detail: "ERR_INTERNET_DISCONNECTED", code: -106, retryable }, ...patch });
const FRESH: RetryMemory = { spentFor: null, wasShown: true };

test("WR-11: two failures in a row give exactly one automatic reload", () => {
  let step = retryStep(FRESH, failed(), true, false);
  assert.equal(step.reload, false, "a failure on screen waits for the network or a return");
  step = retryStep(step.memory, failed(), true, true);
  assert.equal(step.reload, true, "the network is back");
  step = retryStep(step.memory, state({ loading: true }), true, false);
  step = retryStep(step.memory, failed(), true, true);
  assert.equal(step.reload, false, "the second failure keeps the Reload button");
  step = retryStep(step.memory, state(), true, false);
  assert.equal(step.memory.spentFor, null, "a page that loaded earns the next failure its own retry");
  assert.equal(retryStep(step.memory, failed(), true, true).reload, true);
});

test("WR-11: a failed tab is asked again when it is shown again, and another address gets its own try", () => {
  let step = retryStep(FRESH, failed(), false, true);
  assert.equal(step.reload, false, "hidden: the network coming back reloads nothing");
  step = retryStep(step.memory, failed(), true, false);
  assert.equal(step.reload, true, "shown again");
  step = retryStep(step.memory, failed({ url: "https://other.example/" }), true, true);
  assert.equal(step.reload, true, "the address changed: the spent retry was for the old one");
});

test("WR-10, WR-12: main's no is final, and a closed view is not reloaded", () => {
  assert.equal(retryStep(FRESH, failed({}, false), true, true).reload, false);
  assert.equal(retryStep(FRESH, state({ problem: { kind: "failed", detail: "ERR_CONNECTION_RESET" } }), true, true).reload, false, "an older desktop says nothing: no retry");
  assert.equal(retryStep(FRESH, state({ problem: { kind: "certificate", detail: "x", retryable: true } }), true, true).reload, false);
  assert.equal(retryStep(FRESH, failed({ live: false }), true, true).reload, false);
  assert.equal(retryStep(FRESH, null, true, true).reload, false);
});
