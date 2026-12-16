// The Explorer's dot-file switch (asap #247): off by default; on, a tree lists no dot name; a flip in this
// frame or another frame of the origin makes the tree list again; the menu names the switch's next state.
import assert from "node:assert/strict";
import test from "node:test";

import { DOT_FILES_KEY, dotListing, hidesDotFiles, onDotFilesChanged, setHidesDotFiles } from "../../src/editor-client/dotFiles.ts";
import { desktopMenuItems } from "../../src/editor-client/desktopMenu.ts";
import { createDiskProvider } from "../../src/features/ide/vfs/diskProvider.ts";
import { parseVPath } from "../../src/features/ide/vfs/vpath.ts";
import type { NodeFsClient } from "../../src/features/ide/vfs/nodeFsClient.ts";

function memoryStore() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
}

const ENTRIES = [".env", ".github", ".git", "src", "README.md", ".osionos-0123456789abcdef0123456789abcdef.tmp"].map((name) => ({ name, kind: name.includes(".") && !name.startsWith(".") ? "file" : "dir" }));

function clientWith(): NodeFsClient {
  return {
    request: async (op: string) => (op === "list" ? { entries: ENTRIES } : op === "watch" ? { watch: 1 } : {}),
    onWatch: () => () => undefined,
    onRootsChanged: () => () => undefined,
    close: () => undefined,
  } as unknown as NodeFsClient;
}

test("the switch is off by default and holds what it was set to", () => {
  const store = memoryStore();
  assert.equal(hidesDotFiles(store), false);
  setHidesDotFiles(true, store);
  assert.deepEqual([hidesDotFiles(store), store.getItem(DOT_FILES_KEY)], [true, "1"]);
  setHidesDotFiles(false, store);
  assert.equal(hidesDotFiles(store), false);
  assert.equal(hidesDotFiles(null), false, "no storage reads as off");
});

test("a tree lists dot names only while the switch is off; version control and main's temps never", async () => {
  let hide = false;
  const provider = createDiskProvider(clientWith(), "r1", { hides: (name) => name.startsWith(".") && hide });
  const names = async () => (await provider.list(parseVPath("disk://r1/"))).map((entry) => entry.name);
  assert.deepEqual(await names(), [".env", ".github", "src", "README.md"]);
  hide = true;
  assert.deepEqual(await names(), ["src", "README.md"]);
  const plain = createDiskProvider(clientWith(), "r1");
  assert.deepEqual((await plain.list(parseVPath("disk://r1/"))).map((entry) => entry.name), [".env", ".github", "src", "README.md"], "a tree without the switch lists them");
});

test("a flip makes a watching tree list again, and its end leaves no listener", async () => {
  let flip: () => void = () => {};
  let live = 0;
  const provider = createDiskProvider(clientWith(), "r1", {
    hides: () => false,
    onHidesChanged: (changed) => { live += 1; flip = changed; return () => { live -= 1; }; },
  });
  await provider.list(parseVPath("disk://r1/"));
  const events: string[] = [];
  const controller = new AbortController();
  const watching = provider.watch(parseVPath("disk://r1/"), (event) => events.push(`${event.type}:${event.path.uri}`), controller.signal);
  flip();
  assert.deepEqual(events, ["write:disk://r1/"]);
  controller.abort();
  await watching;
  assert.equal(live, 0);
});

test("a flip in this frame or another frame of the origin reaches the listener", () => {
  const target = new EventTarget();
  const store = memoryStore();
  let told = 0;
  const stop = onDotFilesChanged(() => { told += 1; }, target as unknown as Window);
  setHidesDotFiles(true, store);
  target.dispatchEvent(Object.assign(new Event("storage"), { key: DOT_FILES_KEY }));
  target.dispatchEvent(Object.assign(new Event("storage"), { key: "something.else" }));
  assert.equal(told, 2);
  stop();
  setHidesDotFiles(false, store);
  target.dispatchEvent(Object.assign(new Event("storage"), { key: DOT_FILES_KEY }));
  assert.equal(told, 2);
  assert.equal(typeof dotListing.hides, "function");
});

test("the folder's own menu names the switch's next state; a row's menu has none", () => {
  const LOCAL = { kind: "local", readOnly: false } as const;
  const DOTS = new Set(["hideDotFiles", "showDotFiles"]);
  const dots = (at: Parameters<typeof desktopMenuItems>[0]) => desktopMenuItems(at).filter((item) => DOTS.has(item.id)).map(({ id, label }) => [id, label]);
  assert.deepEqual(dots({ row: false, held: null, edits: true, root: LOCAL, dotHidden: false }), [["hideDotFiles", "Hide Dot Files"]]);
  assert.deepEqual(dots({ row: false, held: null, edits: true, root: LOCAL, dotHidden: true }), [["showDotFiles", "Show Dot Files"]]);
  assert.deepEqual(dots({ row: true, file: true, held: null, edits: true, root: LOCAL }), []);
  assert.deepEqual(dots({ row: false, held: null, edits: true, root: { kind: "machine", readOnly: false } }), [["hideDotFiles", "Hide Dot Files"]], "a machine's tree has it too");
});
