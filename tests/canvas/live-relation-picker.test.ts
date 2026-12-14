/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-relation-picker.test.ts                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 14:50:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 14:50:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import {
  canClearRelation,
  isSingleRelation,
  pickRelationValue,
  relationSearchPlaceholder,
} from "../../src/shared/notion-database-sys/src/components/cellEditors/relationPickerModel.ts";
import { mapLiveColumn } from "../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts";
import type { LiveColumnSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

const fkColumn = (nullable: boolean, inferred = false): LiveColumnSchema => ({
  name: "city_id",
  native_type: "INTEGER",
  normalized_type: "integer",
  nullable,
  default: null,
  enum_values: null,
  references: { table: "city", column: "city_id" },
  inferred,
});

test("declared and inferred live foreign keys map to single-row relations and preserve nullability", () => {
  const nonNullFk = mapLiveColumn(fkColumn(false, false), "sakila");
  assert.equal(nonNullFk.type, "relation");
  assert.equal(nonNullFk.relationConfig?.databaseId, "baas:sakila:city");
  assert.equal(nonNullFk.relationConfig?.limit, 1);
  assert.equal(nonNullFk.nullable, false);

  const nullableInferredFk = mapLiveColumn(fkColumn(true, true), "sakila");
  assert.equal(nullableInferredFk.type, "relation");
  assert.equal(nullableInferredFk.relationConfig?.limit, 1);
  assert.equal(nullableInferredFk.nullable, true);
});

test("single-row FK picker replaces the value, closes on pick, uses table placeholder, and guards clearing on nullable", () => {
  const nonNullFk = mapLiveColumn(fkColumn(false), "sakila");
  const nullableFk = mapLiveColumn(fkColumn(true), "sakila");

  assert.equal(isSingleRelation(nonNullFk), true);
  assert.equal(canClearRelation(nonNullFk), false);
  assert.equal(canClearRelation(nullableFk), true);
  assert.equal(relationSearchPlaceholder(nonNullFk, "city"), "Choose a city row…");

  const picked = pickRelationValue(["baas:sakila:city:1"], "baas:sakila:city:300", true);
  assert.deepEqual(picked, { next: ["baas:sakila:city:300"], close: true });

  const rePickedSame = pickRelationValue(["baas:sakila:city:300"], "baas:sakila:city:300", true);
  assert.deepEqual(rePickedSame, { next: ["baas:sakila:city:300"], close: true });
});

test("Notion multi-relation picker keeps append/toggle, open state, Link or create placeholder, and clearable chips", () => {
  const notionRelation = {
    relationConfig: { databaseId: "db-tasks", type: "two_way" as const },
  };

  assert.equal(isSingleRelation(notionRelation), false);
  assert.equal(canClearRelation(notionRelation), true);
  assert.equal(relationSearchPlaceholder(notionRelation, "Tasks"), "Link or create a page…");

  const added = pickRelationValue(["page-1"], "page-2", false);
  assert.deepEqual(added, { next: ["page-1", "page-2"], close: false });

  const toggledOff = pickRelationValue(["page-1", "page-2"], "page-1", false);
  assert.deepEqual(toggledOff, { next: ["page-2"], close: false });
});
