/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   table-row-lock.test.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*   Created: 2026/12/12 15:52:53 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 15:52:53 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  canCreateSubItem,
  canEditRow,
  isRowLocked,
  rowMenuItems,
} from "@/shared/notion-database-sys/src/components/views/table/rowLock";

test("absent row lock predicate leaves rows unlocked", () => {
  assert.equal(isRowLocked("page-1"), false);
  assert.equal(canEditRow("page-1"), true);
  assert.equal(canCreateSubItem("page-1"), true);
  assert.deepEqual(rowMenuItems("page-1"), ["Open page", "Duplicate", "Delete"]);
});

test("locked row exposes only Open page and refuses editing and sub-items", () => {
  const predicate = (pageId: string) => pageId === "locked";
  assert.equal(isRowLocked("locked", predicate), true);
  assert.equal(canEditRow("locked", predicate), false);
  assert.equal(canCreateSubItem("locked", predicate), false);
  assert.deepEqual(rowMenuItems("locked", predicate), ["Open page"]);
});

test("unlocked row permits editing and sub-item creation", () => {
  const predicate = (pageId: string) => pageId === "locked";
  assert.equal(canEditRow("normal", predicate), true);
  assert.equal(canCreateSubItem("normal", predicate), true);
  assert.deepEqual(rowMenuItems("normal", predicate), ["Open page", "Duplicate", "Delete"]);
});

// Caveat: a source check — it proves the guard is gone, not that the chevron expands on screen.
test("a locked row can still be expanded", () => {
  const source = readFileSync("src/shared/notion-database-sys/src/components/views/table/subItemsContext.tsx", "utf8");
  const start = source.indexOf("toggle: (id) =>");
  assert.ok(start > 0);
  const toggle = source.slice(start, source.indexOf("rowsFor:", start));
  assert.ok(toggle.includes("ensureLoaded(id)"));
  assert.ok(!toggle.includes("isRowLocked"));
});

// Caveat: a source check — it proves a locked row no longer returns before its rows, not what is on screen.
test("a locked row renders its sub-items and withholds only the new one", () => {
  const source = readFileSync("src/shared/notion-database-sys/src/components/views/table/SubItemRows.tsx", "utf8");
  assert.ok(!/canCreateSubItem\([^)]*\)\) return null/.test(source));
  assert.match(source, /\{canCreate && <tr role="row"[^\n]*sub\.create\(recordId\)/);
});
