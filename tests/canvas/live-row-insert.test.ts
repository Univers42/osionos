// Which attached tables take a one-click empty row, and how typed text becomes an insert value.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  convert,
  liveInsertColumns,
  liveInsertData,
  publishConfirmedInsert,
  requiredOnInsert,
  liveInsertValue,
  liveTableTakesEmptyRow,
} from "../../src/shared/notion-database-sys/src/store/live/liveRowInsert.ts";
import { setLiveWriteNotifier } from "../../src/shared/notion-database-sys/src/store/live/liveNotice.ts";
import type { LiveColumnSchema, LiveTableSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

function column(name: string, over: Partial<LiveColumnSchema> = {}): LiveColumnSchema {
  return { name, native_type: "text", normalized_type: "text", nullable: true, default: null, enum_values: null, references: null, inferred: false, ...over };
}
const table = (columns: LiveColumnSchema[]): LiveTableSchema => ({ name: "t", primary_key: ["id"], columns });

test("a key the engine generates and nullable columns take an empty row", () => {
  const serial = table([column("id", { normalized_type: "integer", nullable: false, default: "nextval('t_id_seq')" }), column("note")]);
  assert.equal(liveTableTakesEmptyRow(serial), true);
});

test("a required column without a default asks for a value", () => {
  const album = table([
    column("id", { normalized_type: "integer", nullable: false }),
    column("Title", { nullable: false }),
    column("ArtistId", { normalized_type: "integer", nullable: false }),
    column("created", { nullable: false, default: "now()" }),
  ]);
  assert.equal(liveTableTakesEmptyRow(album), false);
  assert.deepEqual(requiredOnInsert(album).map(c => c.name), ["Title", "ArtistId"]);
  assert.throws(() => liveInsertData(album, { Title: "A", ArtistId: "x" }), /valid integer/);
  assert.deepEqual(liveInsertData(album, { Title: "A", ArtistId: "7" }), { Title: "A", ArtistId: 7 });
});

test("an integer key is omitted and an untouched nullable title is null", () => {
  const id = column("id", { normalized_type: "integer", nullable: false });
  const genre = table([id, column("Name")]);
  assert.deepEqual(requiredOnInsert(genre), []);
  assert.deepEqual(liveInsertData(genre, {}), { Name: null });
  assert.deepEqual(liveInsertData(table([id]), {}), {});
  const composite = { ...genre, primary_key: ["id", "Name"] };
  assert.deepEqual(requiredOnInsert(composite).map(c => c.name), ["id", "Name"]);
  assert.throws(() => liveInsertData(composite, { id: "1", Name: "" }), /value for Name/);
});

test("sampled document fields are never required, and scope columns are not offered", () => {
  const documents = table([column("_id", { nullable: false, inferred: true }), column("name", { nullable: false, inferred: true }), column("owner_id", { nullable: false })]);
  assert.equal(liveTableTakesEmptyRow(documents), true);
  assert.deepEqual(liveInsertColumns(documents).map((c) => c.name), ["name"]);
});

test("typed text becomes the column's wire value, or an error the owner can act on", () => {
  assert.equal(liveInsertValue(column("n", { normalized_type: "integer" }), "42"), 42);
  assert.equal(liveInsertValue(column("b", { normalized_type: "boolean" }), "true"), true);
  assert.equal(liveInsertValue(column("big", { normalized_type: "bigint" }), "9007199254740993"), "9007199254740993");
  assert.deepEqual(liveInsertValue(column("j", { normalized_type: "json" }), '{"a":1}'), { a: 1 });
  assert.equal(liveInsertValue(column("d", { normalized_type: "date" }), "2026-12-11"), "2026-12-11");
  assert.throws(() => liveInsertValue(column("n", { normalized_type: "integer" }), "4.5"), /valid integer value for n/);
  assert.throws(() => liveInsertValue(column("a", { normalized_type: "array" }), '{"a":1}'), /valid array value for a/);
});

test("a refused insert reports the engine text and publishes no row", async () => {
  const rows: unknown[] = [];
  const notices: string[] = [];
  const message = "NOT NULL constraint failed: Album.ArtistId";
  setLiveWriteNotifier(notice => notices.push(notice.message));
  try {
    for (const status of [409, 422, 500, 0]) {
      const error = await publishConfirmedInsert("Album", { status, body: { message } }, async body => {
        rows.push(body);
      });
      assert.ok(error?.includes(message));
      assert.equal(notices.at(-1), error);
    }
    assert.deepEqual(rows, []);
  } finally {
    setLiveWriteNotifier(null);
  }
});

test("classic live New bypasses the workspace page and template callbacks", () => {
  const components = new URL("../../src/shared/notion-database-sys/src/components/", import.meta.url);
  const actions = readFileSync(new URL("topBar/TopBarActions.tsx", components), "utf8");
  const live = readFileSync(new URL("views/table/LiveNewRowDialog.tsx", components), "utf8");
  assert.match(actions, /canCreate && mount && \(\s*<LiveNewButton/);
  assert.match(actions, /canCreate && !mount && \(templates/);
  assert.doesNotMatch(live, /openPage|onOpenPage|onNewPage|addPage/);
});

test("auto contract skips required check even when heuristic would require it", () => {
  const withAuto = {
    name: "items",
    primary_key: ["id", "tenant"],
    columns: [
      column("id", {
        normalized_type: "text",
        nullable: false,
        contract: { family: "text", auto: "identity" },
      }),
      column("tenant", { normalized_type: "text", nullable: false }),
    ],
  };
  assert.deepEqual(requiredOnInsert(withAuto).map(c => c.name), ["tenant"]);

  const withoutContract = {
    ...withAuto,
    columns: [
      column("id", { normalized_type: "text", nullable: false }),
      column("tenant", { normalized_type: "text", nullable: false }),
    ],
  };
  assert.deepEqual(requiredOnInsert(withoutContract).map(c => c.name), ["id", "tenant"]);
});

test("identity_always columns are omitted from insert fields and payload", () => {
  const t = table([
    column("id", {
      normalized_type: "integer",
      nullable: false,
      contract: { family: "integer", auto: "identity_always" },
    }),
    column("seq", {
      normalized_type: "integer",
      nullable: false,
      contract: { family: "integer", auto: "identity" },
    }),
    column("title", { nullable: false }),
  ]);
  assert.deepEqual(liveInsertColumns(t).map(c => c.name), ["seq", "title"]);
  assert.deepEqual(requiredOnInsert(t).map(c => c.name), ["title"]);
  const payload = liveInsertData(t, { id: "99", title: "Hello" });
  assert.deepEqual(payload, { title: "Hello" });
  assert.equal(Object.hasOwn(payload, "id"), false);
});

test("insert follows cell number rules, text caps, and nullable empty clearing", () => {
  const dec = column("amount", {
    native_type: "decimal(20,6)",
    normalized_type: "decimal",
    contract: { family: "decimal", precision: 20, scale: 6 },
  });
  assert.equal(liveInsertValue(dec, "12345678901234.123456"), "12345678901234.123456");

  const smallint = column("qty", {
    native_type: "smallint",
    normalized_type: "integer",
    contract: { family: "integer", min: "-32768", max: "32767" },
  });
  assert.equal(liveInsertValue(smallint, "42"), 42);
  assert.throws(() => liveInsertValue(smallint, "32768"), /between -32768 and 32767/);

  const varchar5 = column("code", {
    native_type: "varchar(5)",
    normalized_type: "text",
    contract: { family: "text", max_chars: 5, enforced: true },
  });
  assert.equal(liveInsertValue(varchar5, "😀😀😀😀😀"), "😀😀😀😀😀");
  assert.throws(() => liveInsertValue(varchar5, "abcdef"), /code holds at most 5 characters\./);

  assert.equal(convert(dec, ""), null);
  assert.equal(convert(varchar5, ""), null);
});
