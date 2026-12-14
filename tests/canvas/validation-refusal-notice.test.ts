import assert from "node:assert/strict";
import test from "node:test";

import {
  setLiveWriteNotifier,
  type LiveWriteNotice,
} from "../../src/shared/notion-database-sys/src/store/live/liveNotice.ts";
import {
  commitCellEdit,
  commitCellEdits,
} from "../../src/shared/notion-database-sys/src/store/refusedCellNotice.ts";
import { createDatabaseStore } from "../../src/shared/notion-database-sys/src/store/useDatabaseStore.ts";

Object.assign(globalThis, {
  location: { hash: "", search: "" },
  history: { replaceState: (): void => undefined },
});

function setupStore(readOnly = false) {
  const store = createDatabaseStore();
  store.setState({
    databases: {
      db1: {
        id: "db1",
        name: "Tasks",
        icon: "",
        properties: {
          title: { id: "title", name: "Title", type: "title" },
          count: { id: "count", name: "Count", type: "number" },
        },
        titlePropertyId: "title",
        readOnly,
      },
    },
    views: {},
    pages: {
      p1: {
        id: "p1",
        databaseId: "db1",
        properties: { title: "Alpha", count: 10 },
        createdAt: "",
        updatedAt: "",
      },
      p2: {
        id: "p2",
        databaseId: "db1",
        properties: { title: "Beta", count: 20 },
        createdAt: "",
        updatedAt: "",
      },
    },
    activeDbmsSource: "adapter",
  } as never);
  return store;
}

function captureNotices(fn: (notices: LiveWriteNotice[]) => void): LiveWriteNotice[] {
  const notices: LiveWriteNotice[] = [];
  setLiveWriteNotifier((notice) => notices.push(notice));
  try {
    fn(notices);
  } finally {
    setLiveWriteNotifier(null);
  }
  return notices;
}

test("(a) commitCellEdit with a refused value emits one notice, leaves value unchanged, returns false", () => {
  const store = setupStore();
  let applied = true;
  const notices = captureNotices(() => {
    applied = commitCellEdit(store, "p1", "count", "not-a-number");
  });

  assert.equal(applied, false);
  assert.equal(store.getState().pages.p1.properties.count, 10);
  assert.equal(notices.length, 1);
  assert.equal(notices[0].table, "Tasks");
  assert.equal(notices[0].resolution, "unknown");
  assert.match(notices[0].message, /"Count" was not changed:/);
  assert.ok(!notices[0].message.endsWith(".."));
});

test("(b) commitCellEdit with a valid value emits no notice, stores value, returns true", () => {
  const store = setupStore();
  let applied = false;
  const notices = captureNotices(() => {
    applied = commitCellEdit(store, "p1", "count", "42");
  });

  assert.equal(applied, true);
  assert.equal(store.getState().pages.p1.properties.count, 42);
  assert.equal(notices.length, 0);
});

test("(c) commitCellEdit on a read-only database emits no notice", () => {
  const store = setupStore(true);
  let applied = false;
  const notices = captureNotices(() => {
    applied = commitCellEdit(store, "p1", "count", "not-a-number");
  });

  assert.equal(applied, true);
  assert.equal(store.getState().pages.p1.properties.count, 10);
  assert.equal(notices.length, 0);
});

test("(d) commitCellEdits with three writes (two refused) emits one summary notice", () => {
  const store = setupStore();
  const notices = captureNotices(() => {
    commitCellEdits(store, [
      { pageId: "p1", propId: "title", value: "Updated" },
      { pageId: "p1", propId: "count", value: "bad-1" },
      { pageId: "p2", propId: "count", value: "bad-2" },
    ]);
  });

  assert.equal(store.getState().pages.p1.properties.title, "Updated");
  assert.equal(store.getState().pages.p1.properties.count, 10);
  assert.equal(store.getState().pages.p2.properties.count, 20);
  assert.equal(notices.length, 1);
  assert.equal(notices[0].table, "Tasks");
  assert.equal(notices[0].resolution, "unknown");
  assert.ok(notices[0].message.startsWith("2 cells were not changed. First:"));
  assert.match(notices[0].message, /First: "Count": /);
  assert.ok(!notices[0].message.endsWith(".."));
});

test("(e) direct updatePageProperty with a refused value returns the reason and emits no notice", () => {
  const store = setupStore();
  let reason: string | null = null;
  const notices = captureNotices(() => {
    reason = store.getState().updatePageProperty("p1", "count", "not-a-number");
  });

  assert.equal(typeof reason, "string");
  assert.ok((reason ?? "").length > 0);
  assert.equal(store.getState().pages.p1.properties.count, 10);
  assert.equal(notices.length, 0);
});
