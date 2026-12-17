// A database of live objects (ruling apps-os AO121, AO131): rows are computed when asked,
// nothing is written, and any number of changes between two frames is one reload.
import assert from "node:assert/strict";
import test from "node:test";

import type { NotionState, Page } from "@notion-db/object-database";

import { createReadOnlyLiveAdapter, type Schedule } from "../../src/widgets/database-view/model/readOnlyLiveAdapter.ts";

const row = (id: string, databaseId = "db"): Page => ({ id, databaseId, properties: { t: id }, content: [], createdAt: "", updatedAt: "", createdBy: "", lastEditedBy: "" });

function rig() {
  let rows = [row("a"), row("b"), row("c", "other")];
  let changed: (() => void) | null = null;
  let watches = 0;
  const frames: Array<() => void> = [];
  const schedule: Schedule = (flush) => void frames.push(flush);
  const adapter = createReadOnlyLiveAdapter({
    state: (): NotionState => ({ databases: {}, pages: Object.fromEntries(rows.map((page) => [page.id, page])), views: {} }),
    watch: (tell) => {
      watches += 1;
      changed = tell;
      return () => { changed = null; };
    },
  }, schedule);
  return {
    adapter,
    set: (next: Page[]) => { rows = next; changed?.(); },
    change: () => changed?.(),
    frame: () => { for (const flush of frames.splice(0)) flush(); },
    watching: () => changed !== null,
    watches: () => watches,
  };
}

test("rows are read from the source each time, by database and up to a limit", async () => {
  const { adapter, set } = rig();
  assert.deepEqual((await adapter.findPages({ databaseId: "db" })).map((page) => page.id), ["a", "b"]);
  assert.deepEqual((await adapter.findPages({ databaseId: "db", limit: 1 })).map((page) => page.id), ["a"]);
  assert.equal((await adapter.getPage("c"))?.databaseId, "other");
  assert.equal(await adapter.getPage("nope"), null);
  set([row("z")]);
  assert.deepEqual(Object.keys((await adapter.loadState()).pages), ["z"]);
});

test("fifty changes between two frames are one reload, and the next change is another (AO131)", () => {
  const { adapter, change, frame } = rig();
  const seen: string[] = [];
  adapter.subscribe?.((event) => seen.push(event.type));
  for (let i = 0; i < 50; i += 1) change();
  assert.deepEqual(seen, []);
  frame();
  assert.deepEqual(seen, ["state-replaced"]);
  change();
  frame();
  assert.equal(seen.length, 2);
});

test("the source is watched once while anyone listens, and not after the last one leaves", () => {
  const { adapter, change, frame, watching, watches } = rig();
  const seen: number[] = [];
  const offOne = adapter.subscribe?.(() => seen.push(1));
  const offTwo = adapter.subscribe?.(() => seen.push(2));
  assert.equal(watches(), 1);
  offOne?.();
  change();
  frame();
  assert.deepEqual(seen, [2]);
  offTwo?.();
  assert.equal(watching(), false);
  // A reload that was already waiting when the last listener left tells nobody.
  adapter.subscribe?.(() => seen.push(3))?.();
  frame();
  assert.deepEqual(seen, [2]);
});

test("a write changes nothing and asks for a reload; a schema write does nothing", async () => {
  const { adapter, frame } = rig();
  const seen: string[] = [];
  adapter.subscribe?.((event) => seen.push(event.type));
  const before = JSON.stringify(await adapter.loadState());
  await adapter.insertPage("db", { databaseId: "db", properties: {}, content: [], createdAt: "", updatedAt: "", createdBy: "", lastEditedBy: "" });
  assert.deepEqual((await adapter.patchPage("a", { t: "changed" })).properties, { t: "a" });
  await adapter.deletePage("a");
  await assert.rejects(adapter.patchPage("nope", {}), /read-only/);
  await adapter.addProperty("db", { id: "p", name: "P", type: "text" });
  await adapter.removeProperty("db", "t");
  await adapter.changePropertyType("db", "t", "number");
  assert.equal(JSON.stringify(await adapter.loadState()), before);
  frame();
  assert.deepEqual(seen, ["state-replaced"]);
  assert.equal("persistState" in adapter, false);
});
