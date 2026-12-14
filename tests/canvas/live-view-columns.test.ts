/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-view-columns.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A column added in the engine AFTER a table view was saved must appear in
// that view on the next load, while a column the user hid stays hidden. The
// discriminator is knownProperties (the schema at save time): without it a
// legacy view cannot tell "hidden" from "not yet existing", so it is never
// touched. Proves the pure reconciliation (liveViewColumns): append in schema
// order, no duplicates, non-table/foreign/legacy views untouched, and the
// same-reference rules that keep the adapter's reload-echo guard firing.

import assert from "node:assert/strict";
import test from "node:test";

import { revealNewColumns, stampKnownColumns } from "../../src/shared/notion-database-sys/src/store/live/liveViewColumns.ts";
import type { ViewConfig } from "../../src/shared/notion-database-sys/src/component/types.ts";

const DB = "baas:pg-shop:orders";

function view(over: Partial<ViewConfig> & { id: string }): ViewConfig {
  return {
    databaseId: DB,
    name: over.id,
    type: "table",
    filters: [],
    filterConjunction: "and",
    sorts: [],
    visibleProperties: ["id", "name"],
    settings: {},
    ...over,
  };
}

test("a column added after the save is appended after the existing visible ones, order unchanged", () => {
  const saved = view({ id: "v", visibleProperties: ["name", "id"], knownProperties: ["id", "name"] });
  const views = { v: saved };
  const revealed = revealNewColumns(views, DB, ["id", "name", "total"]);
  assert.deepEqual(revealed.v.visibleProperties, ["name", "id", "total"]);
  assert.deepEqual(revealed.v.knownProperties, ["id", "name"]);
});

test("a column the user hid stays hidden", () => {
  const saved = view({ id: "v", visibleProperties: ["id"], knownProperties: ["id", "secret"] });
  const views = { v: saved };
  const revealed = revealNewColumns(views, DB, ["id", "secret"]);
  assert.equal(revealed, views);
  assert.equal(revealed.v, saved);
  assert.deepEqual(revealed.v.visibleProperties, ["id"]);
});

test("a legacy view without knownProperties is the same object, nothing revealed", () => {
  const saved = view({ id: "v", visibleProperties: ["id"] });
  const views = { v: saved };
  const revealed = revealNewColumns(views, DB, ["id", "name", "total"]);
  assert.equal(revealed, views);
  assert.equal(revealed.v, saved);
  assert.deepEqual(revealed.v.visibleProperties, ["id"]);
});

test("board, gallery and list views are untouched even with knownProperties", () => {
  const views = {
    b: view({ id: "b", type: "board", visibleProperties: ["id"], knownProperties: ["id"] }),
    g: view({ id: "g", type: "gallery", visibleProperties: ["id"], knownProperties: ["id"] }),
    l: view({ id: "l", type: "list", visibleProperties: ["id"], knownProperties: ["id"] }),
  };
  const revealed = revealNewColumns(views, DB, ["id", "total"]);
  assert.equal(revealed, views);
  assert.equal(revealed.b, views.b);
  assert.equal(revealed.g, views.g);
  assert.equal(revealed.l, views.l);
});

test("a view of another database is untouched", () => {
  const foreign = view({ id: "f", databaseId: "baas:pg-shop:customers", knownProperties: ["id"] });
  const views = { f: foreign };
  const revealed = revealNewColumns(views, DB, ["id", "name", "total"]);
  assert.equal(revealed, views);
  assert.equal(revealed.f, foreign);
  assert.deepEqual(revealed.f.visibleProperties, ["id", "name"]);
});

test("two new columns keep schema order; an already visible id is not duplicated", () => {
  // total is visible but not known: a previous load revealed it and the user
  // has not saved yet — the reveal must be idempotent, not duplicate it.
  const saved = view({
    id: "v",
    visibleProperties: ["id", "name", "total"],
    knownProperties: ["id", "name"],
  });
  const revealed = revealNewColumns({ v: saved }, DB, ["id", "name", "total", "zz", "aa"]);
  assert.deepEqual(revealed.v.visibleProperties, ["id", "name", "total", "zz", "aa"]);
});

test("stampKnownColumns drops ids of columns that no longer exist; same reference when unchanged", () => {
  const saved = view({ id: "v", knownProperties: ["id", "name", "gone"] });
  const foreign = view({ id: "f", databaseId: "baas:pg-shop:customers", knownProperties: ["id"] });
  const views = { v: saved, f: foreign };
  const stamped = stampKnownColumns(views, DB, ["id", "name"]);
  assert.deepEqual(stamped.v.knownProperties, ["id", "name"]);
  assert.equal(stamped.f, foreign);
  const again = stampKnownColumns(stamped, DB, ["id", "name"]);
  assert.equal(again, stamped);
  assert.equal(again.v, stamped.v);
});

test("revealNewColumns returns the same views reference when there is nothing to reveal", () => {
  const saved = view({ id: "v", knownProperties: ["id", "name"] });
  const views = { v: saved };
  assert.equal(revealNewColumns(views, DB, ["id", "name"]), views);
});
