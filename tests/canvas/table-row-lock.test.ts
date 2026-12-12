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
