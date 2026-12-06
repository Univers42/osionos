// groot ADR 0087 B1: "New database" offers four starting layouts. Each template is the
// state of ONE database with ONE view under the id the registry already holds, so the
// opened tab lands on that view and a later load never replaces it with a bare Table.

import assert from "node:assert/strict";
import test from "node:test";

const { DATABASE_TEMPLATES, databaseTemplateState } = await import(
  "../../src/widgets/database-view/model/databaseTemplateState.ts"
);

const ids = { databaseId: "db-x", viewId: "db-x-table", name: "Tasks" };

test("every template is one database with one view under the registry view id", () => {
  assert.deepEqual(DATABASE_TEMPLATES.map((t) => t.id), ["table", "board", "calendar", "gallery"]);
  for (const { id } of DATABASE_TEMPLATES) {
    const state = databaseTemplateState(id, ids);
    assert.deepEqual(Object.keys(state.databases), ["db-x"], id);
    assert.deepEqual(Object.keys(state.views), ["db-x-table"], id);
    const view = state.views["db-x-table"];
    assert.equal(view.type, id);
    assert.equal(view.databaseId, "db-x");
    const db = state.databases["db-x"];
    assert.equal(db.name, "Tasks");
    assert.equal(db.properties[db.titlePropertyId].type, "title");
    for (const prop of view.visibleProperties) assert.ok(db.properties[prop], `${id}: ${prop}`);
    for (const page of Object.values(state.pages)) assert.equal(page.databaseId, "db-x");
  }
});

test("table is the plain Notion default: title column and one empty row", () => {
  const state = databaseTemplateState("table", ids);
  assert.deepEqual(Object.keys(state.databases["db-x"].properties), ["db-x-title"]);
  assert.equal(Object.keys(state.pages).length, 1);
});

test("board groups by a Status select that has its columns", () => {
  const state = databaseTemplateState("board", ids);
  const view = state.views["db-x-table"];
  const status = state.databases["db-x"].properties[view.grouping?.propertyId ?? ""];
  assert.equal(status.type, "select");
  assert.deepEqual(status.options?.map((o) => o.value), ["Not started", "In progress", "Done"]);
});

test("calendar is laid out by a Date property", () => {
  const state = databaseTemplateState("calendar", ids);
  const by = state.views["db-x-table"].settings?.showCalendarBy ?? "";
  assert.equal(state.databases["db-x"].properties[by].type, "date");
});

test("gallery shows cards and a blank name falls back", () => {
  const state = databaseTemplateState("gallery", { ...ids, name: "  " });
  assert.equal(state.views["db-x-table"].settings?.cardSize, "medium");
  assert.equal(state.databases["db-x"].name, "Untitled database");
});
