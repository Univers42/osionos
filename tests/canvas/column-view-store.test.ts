/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   column-view-store.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/09 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/09 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ColumnModeSwitch } from "../../src/shared/notion-database-sys/src/components/topBar/ColumnModeSwitch.tsx";
import { createColumnViewStore, RAW_COLUMN_VIEW } from "../../src/shared/notion-database-sys/src/store/live/columnViewStore.ts";

const key = "osionos.liveColumnView.v1";
const customers = "baas:db1:customers";
const orders = "baas:db1:orders";
const other = "baas:db2:customers";

function fakeStorage(initial: string | null = null) {
  const entries = new Map<string, string>();
  if (initial !== null) entries.set(key, initial);
  return {
    reads: 0,
    writes: 0,
    getItem(name: string) {
      this.reads++;
      return entries.get(name) ?? null;
    },
    setItem(name: string, value: string) {
      this.writes++;
      entries.set(name, value);
    },
    removeItem(name: string) {
      this.writes++;
      entries.delete(name);
    },
  };
}

test("attached tables start raw and local tables ignore preferences", () => {
  const fake = fakeStorage();
  const store = createColumnViewStore(fake);
  let calls = 0;
  store.subscribe(() => { calls++; });
  assert.equal(fake.reads, 0);
  assert.equal(store.get(customers).mode, "raw");
  assert.equal(store.get(customers).asText.size, 0);
  assert.equal(fake.reads, 1);
  store.setMode("local-1", "smart");
  store.setAsText("local-1", "p", true);
  assert.equal(store.get("local-1"), RAW_COLUMN_VIEW);
  assert.equal(calls, 0);
  assert.equal(fake.writes, 0);
});

test("in-memory snapshots change only within the affected database or table", () => {
  const store = createColumnViewStore(null);
  const first = store.get(customers);
  const second = store.get(orders);
  const unrelated = store.get(other);
  assert.equal(store.get(customers), first);
  assert.ok(Object.isFrozen(first));
  store.setMode(customers, "smart");
  const smart = store.get(customers);
  const sibling = store.get(orders);
  assert.notEqual(smart, first);
  assert.notEqual(sibling, second);
  assert.equal(sibling.mode, "smart");
  assert.equal(store.get(other), unrelated);
  assert.equal(unrelated.mode, "raw");
  store.setAsText(customers, "city", true);
  assert.notEqual(store.get(customers), smart);
  assert.equal(smart.asText.size, 0);
  assert.ok(store.get(customers).asText.has("city"));
  assert.equal(store.get(orders), sibling);
  assert.equal(sibling.asText.size, 0);
});

test("only effective changes write and notify subscribed listeners", () => {
  const fake = fakeStorage();
  const store = createColumnViewStore(fake);
  let calls = 0;
  const unsubscribe = store.subscribe(() => { calls++; });
  store.setMode(customers, "smart");
  store.setMode(orders, "smart");
  store.setAsText(customers, "city", false);
  assert.equal(calls, 1);
  assert.equal(fake.writes, 1);
  store.setAsText(customers, "city", true);
  store.setAsText(customers, "city", true);
  assert.equal(calls, 2);
  assert.equal(fake.writes, 2);
  unsubscribe();
  store.setMode(customers, "raw");
  assert.equal(calls, 2);
  assert.equal(fake.writes, 3);
});

test("only non-default preferences survive reload", () => {
  const fake = fakeStorage();
  const store = createColumnViewStore(fake);
  store.setMode(customers, "smart");
  store.setAsText(customers, "city", true);
  assert.equal(fake.getItem(key), '{"v":1,"smart":["db1"],"asText":{"baas:db1:customers":["city"]}}');
  const restored = createColumnViewStore(fake);
  assert.equal(restored.get(orders).mode, "smart");
  assert.ok(restored.get(customers).asText.has("city"));
  restored.setMode(customers, "raw");
  assert.equal(fake.getItem(key), '{"v":1,"smart":[],"asText":{"baas:db1:customers":["city"]}}');
  restored.setAsText(customers, "city", false);
  assert.equal(fake.getItem(key), null);
});

test("invalid storage discards the entire envelope", () => {
  for (const value of [
    "not json", '{"v":2}', '{"v":1,"smart":"db1","asText":{}}',
    '{"v":1,"smart":[],"asText":{"baas:db1:t":"city"}}', "null",
    '{"v":1,"smart":["db1"],"asText":{"baas:db1:t":[1]}}',
  ]) {
    const store = createColumnViewStore(fakeStorage(value));
    assert.deepEqual(store.get("baas:db1:t"), RAW_COLUMN_VIEW);
  }
});

test("blocked writes leave the preference in memory", () => {
  const store = createColumnViewStore({
    ...fakeStorage(),
    setItem() { throw new Error("blocked"); },
  });
  store.setMode(customers, "smart");
  assert.equal(store.get(customers).mode, "smart");
});

test("column views cannot import the database write path", () => {
  const path = "../../src/shared/notion-database-sys/src/store/live/columnViewStore.ts";
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const imports = [...source.matchAll(/(?:from\s+|import\s*\(?\s*)['"]([^'"]+)['"]/g)];
  assert.deepEqual(imports.map(match => match[1]).sort(), ["./columnTool", "./liveTypes"]);
});

test("the column tools group defaults to Raw", () => {
  const html = renderToStaticMarkup(React.createElement(ColumnModeSwitch, { databaseId: customers }));
  assert.match(html, /role="radiogroup" aria-label="Column tools"/);
  assert.equal(html.match(/role="radio"/g)?.length, 2);
  assert.match(html, /aria-checked="true"[^>]*>Raw<\/button>/);
  assert.match(html, /aria-checked="false"[^>]*>Smart<\/button>/);
});
