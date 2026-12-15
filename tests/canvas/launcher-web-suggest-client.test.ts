/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-web-suggest-client.test.ts                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS21, LS24, LS25, LS7: the renderer's half of web suggestions. One debounced request
// per pause, a stale answer dropped by its query id, nothing sent before the notice, and the
// per-device setting that is never synced.

import assert from "node:assert/strict";
import test from "node:test";

import { createSuggestScheduler } from "../../src/widgets/top-bar/model/launcher/suggestScheduler.ts";
import { createWebSuggestPrefs } from "../../src/widgets/top-bar/model/launcher/webSuggestPrefs.ts";
import { firstGray } from "../../src/widgets/top-bar/model/launcher/completion.ts";
import type { WebSuggestAnswer } from "../../src/shared/lib/webTab/suggestBridge.ts";

function fakeTimers() {
  let next = 1;
  const due = new Map<number, () => void>();
  return {
    timer: { set: (run: () => void) => { due.set(next, run); return next++; }, clear: (handle: unknown) => { due.delete(handle as number); } },
    flush: () => { const runs = [...due.values()]; due.clear(); for (const run of runs) run(); },
    pending: () => due.size,
  };
}

function fakeBridge() {
  const asked: { engineId: string; text: string; queryId: number; answer: (rows: string[], paused?: boolean) => void }[] = [];
  let cancels = 0;
  return {
    asked,
    cancels: () => cancels,
    bridge: {
      query: (engineId: string, text: string, queryId: number) => new Promise<WebSuggestAnswer>((resolve) => {
        asked.push({ engineId, text, queryId, answer: (suggestions, paused) => resolve({ queryId, suggestions, paused }) });
      }),
      cancel: () => { cancels += 1; },
    },
  };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test("LS21: a burst of keystrokes sends one request, after the pause, for the last text", () => {
  const clock = fakeTimers();
  const main = fakeBridge();
  const scheduler = createSuggestScheduler({ bridge: main.bridge, timer: clock.timer, onAnswer: () => undefined });
  scheduler.ask("duckduckgo", "wea");
  scheduler.ask("duckduckgo", "weat");
  scheduler.ask("duckduckgo", "weather");
  assert.equal(main.asked.length, 0);
  assert.equal(clock.pending(), 1);
  clock.flush();
  assert.deepEqual(main.asked.map(({ engineId, text }) => [engineId, text]), [["duckduckgo", "weather"]]);
});

test("LS7: type 'ab', type 'abc', the 'ab' answer arrives and draws nothing", async () => {
  const clock = fakeTimers();
  const main = fakeBridge();
  const drawn: [string, readonly string[]][] = [];
  const scheduler = createSuggestScheduler({ bridge: main.bridge, timer: clock.timer, onAnswer: (text, rows) => drawn.push([text, rows]) });
  scheduler.ask("google", "ab");
  clock.flush();
  scheduler.ask("google", "abc");
  clock.flush();
  main.asked[0].answer(["abba"]);
  await settle();
  assert.deepEqual(drawn, []);
  main.asked[1].answer(["abc news"]);
  await settle();
  assert.deepEqual(drawn, [["abc", ["abc news"]]]);
});

test("LS25: cancel drops the pending pause, aborts in main and drops a late answer", async () => {
  const clock = fakeTimers();
  const main = fakeBridge();
  const drawn: string[] = [];
  const scheduler = createSuggestScheduler({ bridge: main.bridge, timer: clock.timer, onAnswer: (text) => drawn.push(text) });
  scheduler.ask("duckduckgo", "weather");
  clock.flush();
  scheduler.ask("duckduckgo", "weather lyon");
  scheduler.cancel();
  assert.equal(clock.pending(), 0);
  assert.equal(main.cancels(), 1);
  main.asked[0].answer(["weather paris"]);
  await settle();
  assert.deepEqual(drawn, []);
});

test("LS21: a paused answer (60 a minute) draws no rows", async () => {
  const clock = fakeTimers();
  const main = fakeBridge();
  const drawn: (readonly string[])[] = [];
  const scheduler = createSuggestScheduler({ bridge: main.bridge, timer: clock.timer, onAnswer: (_text, rows) => drawn.push(rows) });
  scheduler.ask("duckduckgo", "weather");
  clock.flush();
  main.asked[0].answer(["ignored"], true);
  await settle();
  assert.deepEqual(drawn, [[]]);
});

test("a failed bridge call draws nothing and throws nothing", async () => {
  const clock = fakeTimers();
  const drawn: string[] = [];
  const bridge = { query: () => Promise.reject(new Error("main gone")), cancel: () => undefined };
  const scheduler = createSuggestScheduler({ bridge, timer: clock.timer, onAnswer: (text) => drawn.push(text) });
  scheduler.ask("duckduckgo", "weather");
  clock.flush();
  await settle();
  assert.deepEqual(drawn, []);
});

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => { items.set(key, value); },
    removeItem: (key: string) => { items.delete(key); },
  };
}

test("LS24: on by default, not yet noticed; the acknowledgement and the off switch persist per device", () => {
  const storage = memoryStorage();
  const prefs = createWebSuggestPrefs(storage);
  assert.deepEqual(prefs.get(), { off: false, noticed: false });
  let changes = 0;
  const stop = prefs.subscribe(() => { changes += 1; });
  prefs.markNoticed();
  const snapshot = prefs.get();
  assert.equal(prefs.get(), snapshot, "a stable snapshot between changes");
  prefs.setOff(true);
  stop();
  prefs.setOff(false);
  assert.equal(changes, 2);
  const reread = createWebSuggestPrefs(storage);
  assert.deepEqual(reread.get(), { off: false, noticed: true });
  assert.deepEqual([...storage.items.keys()].sort(), ["osionos:launcher:web-suggest:noticed"]);
});

test("LS24: no storage (a locked-down profile) reads as on and not noticed, and never throws", () => {
  const prefs = createWebSuggestPrefs(null);
  prefs.markNoticed();
  assert.deepEqual(prefs.get(), { off: false, noticed: true });
});

test("LS27: web gray is the first suggestion that extends the typed text", () => {
  assert.equal(firstGray("weath", ["weather", "weather paris"]), "er");
  assert.equal(firstGray("weath", ["the weather", "weathering"]), "ering");
  assert.equal(firstGray("weather", ["weather"]), "");
  assert.equal(firstGray("abc", []), "");
});
