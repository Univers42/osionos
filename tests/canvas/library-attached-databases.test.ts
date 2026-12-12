/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   library-attached-databases.test.ts                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/29 18:00:00 by dlesieur          #+#    #+#             */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { attachedCatalog, attachedOpenTarget, isAttachedRow } from "@/widgets/database-view/model/libraryAttachedDatabases";
import {
  AGENT_ROW_PREFIX, COMMAND_ROW_PREFIX, LIB, libraryOption, libraryRecords, SKILL_ROW_PREFIX,
} from "@/widgets/database-view/model/libraryDatabaseModel";
import { libraryItemRef } from "@/widgets/database-view/model/libraryItemDetail";
import { invalidateLiveMounts, subscribeLiveMountCatalog } from "@/widgets/database-view/model/liveMountCatalog";

test("attached databases nest their tables and isolate failed schemas", () => {
  const table = { id: "baas:shop:orders", table: "orders", columnCount: 2 };
  const catalog = attachedCatalog([
    { mount: { dbId: "shop", name: "Shop", engine: "sqlite" }, tables: [table] },
    { mount: { dbId: "dead", name: "Offline", engine: "postgres" }, tables: [], error: "offline" },
  ]);
  const records = libraryRecords({
    pages: [], recents: [], favoriteIds: [], databases: [{ id: table.id, name: "Existing", createdAt: 1 }],
    attached: catalog.rows, skills: [], agents: [], commands: [], media: [], botFiles: [],
    ownerNames: new Map(), userId: "me", privateWorkspaceIds: new Set(),
  });
  assert.equal(Object.keys(records).length, 3);
  const [parent, child] = catalog.rows;
  assert.equal(records[parent.id].properties[LIB.name], "Shop");
  assert.equal(records[parent.id].properties[LIB.location], "");
  assert.equal(records[parent.id].properties[LIB.scope], libraryOption("Attached"));
  assert.equal(records[parent.id].properties[LIB.owner], "");
  assert.equal(records[parent.id].properties[LIB.edited], null);
  assert.equal(records[child.id].properties[LIB.name], "orders");
  assert.equal(records[child.id].properties[LIB.location], "Shop");
  assert.equal(records[child.id].properties[LIB.category], libraryOption("Table"));
  assert.ok(isAttachedRow(parent.id));
  assert.ok(isAttachedRow(child.id));
  assert.deepEqual(catalog.children.get(parent.id), [table]);
  assert.equal(catalog.tables.get(child.id), table);
  assert.equal(attachedOpenTarget(catalog, child.id), table);
  assert.equal(attachedOpenTarget(catalog, parent.id), table);
  assert.equal(attachedOpenTarget(catalog, "library-attached:mount:dead"), undefined);
  for (const { id } of catalog.rows) {
    assert.ok(!["shop", "orders", table.id].includes(id));
    assert.ok(![SKILL_ROW_PREFIX, AGENT_ROW_PREFIX, COMMAND_ROW_PREFIX].some((prefix) => id.startsWith(prefix)));
    assert.equal(libraryItemRef(id), null);
    if (id === parent.id) assert.equal(records[id].properties[LIB.category], libraryOption("Database"));
    assert.equal(records[id].properties[LIB.access], undefined);
    if (id === child.id) assert.equal(records[id].properties[LIB.scope], undefined);
  }
});

// Caveat: these source checks catch changes to the binding but cannot exercise pane focus in Node.
test("Library tables reuse the picker tab and its existing-page lookup", () => {
  const model = (file: string) => readFileSync(`src/widgets/${file}.ts`, "utf8");
  assert.match(model("database-view/model/libraryAttachedDatabases"), /open\(table.id, table.table\)/);
  assert.match(model("database-view/model/libraryItems"), /openAttachedRow\(itemId, .*openTab\(liveDatabaseTab\(id, title\)\)/);
  assert.match(model("workspace-grid/model/layoutPersist"), /function liveDatabaseTab[^}]*pageId: databaseId/);
  assert.match(model("workspace-grid/model/workspaceLayout"), /openTab: [^}]*findOpenTab\(state.root, tab.pageId\);\s*if \(existing\) return focusInPane/);
});

test("Library row lock predicate covers database and table rows only", () => {
  const block = readFileSync("src/widgets/database-view/ui/LibraryDatabaseBlock.tsx", "utf8");
  assert.match(block, /isRowLocked:\s*isAttachedRow/);
  const catalog = attachedCatalog([
    { mount: { dbId: "shop", name: "Shop", engine: "sqlite" }, tables: [
      { id: "baas:shop:orders", table: "orders", columnCount: 2 },
    ] },
  ]);
  const [databaseRow, tableRow] = catalog.rows;
  assert.equal(isAttachedRow(databaseRow.id), true);
  assert.equal(isAttachedRow(tableRow.id), true);
  assert.equal(isAttachedRow("page-normal"), false);
});

test("invalidateLiveMounts notifies mounted catalog subscribers", () => {
  let calls = 0;
  const stop = subscribeLiveMountCatalog(() => { calls += 1; });
  invalidateLiveMounts();
  assert.equal(calls, 1);
  stop();
  invalidateLiveMounts();
  assert.equal(calls, 1);
});
