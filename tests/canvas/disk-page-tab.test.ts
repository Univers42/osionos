// A page named by the files frame opens only when the app's own store knows it (groot ADR 0100,
// LF45): an unknown id gets one re-read of the workspaces, then is dropped.
import assert from "node:assert/strict";
import test from "node:test";

import { openDiskPage, type DiskPageDeps } from "../../src/features/machines/model/diskPageTab.ts";

const ID = "0d15c5a0-0000-4000-8000-0000000000a1";

function deps(known: boolean, learns: boolean) {
  const calls = { learn: 0, opened: [] as string[] };
  let has = known;
  const wired: DiskPageDeps = {
    pageOf: (pageId) => (has && pageId === ID ? { workspaceId: "w1", title: "Notes" } : undefined),
    learn: async () => { calls.learn += 1; has = has || learns; },
    open: (pageId, page) => { calls.opened.push(`${pageId}@${page.workspaceId}`); },
  };
  return { wired, calls };
}

test("a known page opens at once, without re-reading anything", async () => {
  const { wired, calls } = deps(true, false);
  assert.equal(await openDiskPage(ID, wired), true);
  assert.deepEqual(calls, { learn: 0, opened: [`${ID}@w1`] });
});

test("a page of a folder attached a moment ago opens after one re-read", async () => {
  const { wired, calls } = deps(false, true);
  assert.equal(await openDiskPage(ID, wired), true);
  assert.deepEqual(calls, { learn: 1, opened: [`${ID}@w1`] });
});

test("LF45: an id the store never learns opens nothing", async () => {
  const { wired, calls } = deps(false, false);
  assert.equal(await openDiskPage(ID, wired), false);
  assert.deepEqual(calls, { learn: 1, opened: [] });
});
