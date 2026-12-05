/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-frecency.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { QuotaStorage } from "./quota-storage.ts";

const storage = new QuotaStorage();
Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: storage });

const {
  FRECENCY_CAP, FRECENCY_HALF_LIFE_MS, frecencyStorageKey, nextFrecency, parseFrecency, readFrecency, recordPick,
} = await import("../../src/widgets/top-bar/model/launcher/frecency.ts");

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 5);
const KEY = frecencyStorageKey("u1", "ws1");

beforeEach(() => storage.clear());

test("LC14 the key is scoped per user and workspace", () => {
  assert.equal(KEY, "osionos:launcher-frecency:u1:ws1");
  recordPick("u1", "ws1", "page:a", NOW);
  assert.equal(readFrecency("u2", "ws1", NOW).size, 0);
  assert.equal(readFrecency("u1", "ws2", NOW).size, 0);
  assert.equal(readFrecency("u1", "ws1", NOW).has("page:a"), true);
});

test("LC14 the half-life is 30 days and the first pick lands at now", () => {
  assert.equal(FRECENCY_HALF_LIFE_MS, 30 * DAY);
  assert.equal(nextFrecency(undefined, NOW), NOW);
});

test("LC14 two picks against the closed form f' = now + ln(e^(λ(f−now)) + 1)/λ", () => {
  const lambda = Math.LN2 / (30 * DAY);
  const first = nextFrecency(undefined, NOW);
  const later = NOW + 30 * DAY;
  const second = nextFrecency(first, later);
  // One half-life later the old pick weighs 1/2, so S = 1.5.
  assert.ok(Math.abs(second - (later + Math.log(1.5) / lambda)) < 1e-3);
  // Two picks at the same instant: S = 2, so f moves one half-life ahead.
  assert.ok(Math.abs(nextFrecency(NOW, NOW) - (NOW + 30 * DAY)) < 1e-3);
  recordPick("u1", "ws1", "page:a", NOW);
  recordPick("u1", "ws1", "page:a", later);
  assert.ok(Math.abs((readFrecency("u1", "ws1", later).get("page:a") ?? 0) - second) < 1e-3);
});

test("LC14 corrupt JSON and non-object blobs read as empty", () => {
  for (const text of ["{not json", "[1,2]", "42", "null", "\"s\"", null]) assert.equal(parseFrecency(text, NOW).size, 0);
});

test("LC14 NaN, Infinity, strings and far-future values drop only their entry", () => {
  const text = JSON.stringify({ "page:ok": NOW - DAY, "page:str": "NaN", "page:inf": "Infinity", "page:null": null, "page:future": NOW + 400 * DAY })
    .replace("}", ",\"page:big\":1e400}");
  assert.deepEqual([...parseFrecency(text, NOW).keys()], ["page:ok"]);
});

test("LC14 reading never writes; a pick writes once", () => {
  readFrecency("u1", "ws1", NOW);
  assert.equal(storage.data.size, 0);
  recordPick("u1", "ws1", "command:x", NOW);
  assert.deepEqual(JSON.parse(storage.getItem(KEY) ?? "{}"), { "command:x": NOW });
});

test("LC14 a quota throw never reaches the caller; the pick is kept in memory", () => {
  storage.refused.add(KEY);
  const table = recordPick("u1", "ws1", "page:a", NOW);
  assert.equal(table.get("page:a"), NOW);
  assert.equal(storage.getItem(KEY), null);
});

test("LC14 the 301st entry evicts the lowest f", () => {
  const seeded = Object.fromEntries(Array.from({ length: FRECENCY_CAP }, (_, i) => [`page:p${i}`, NOW - (i + 1) * DAY]));
  storage.setItem(KEY, JSON.stringify(seeded));
  const table = recordPick("u1", "ws1", "page:new", NOW);
  assert.equal(FRECENCY_CAP, 300);
  assert.equal(table.size, 300);
  assert.equal(table.has("page:new"), true);
  assert.equal(table.has(`page:p${FRECENCY_CAP - 1}`), false);
  assert.equal(Object.keys(JSON.parse(storage.getItem(KEY) ?? "{}")).length, 300);
});
