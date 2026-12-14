// U2 data flow step 3 (ruling 2026-12-14 workbench): the app trusts a file frame's diagnostics only
// by their shape. A uri is a disk: model uri of a root id and a rel path, never a path on the disk.
import assert from "node:assert/strict";
import test from "node:test";

import { EDITOR_DIAGNOSTICS, EDITOR_REVEAL_LINE, EDITOR_SHOWN, readAppToEditor, readEditorToApp } from "../../src/features/machines/model/editorFrameProtocol.ts";
import { MAX_DIAGNOSTICS, MAX_MESSAGE } from "../../src/features/machines/model/frameDiagnostics.ts";

const KEY = "a1b2c3d4e5f6a7b8";
const URI = "disk://0123456789abcdef/src/App%20one.tsx";
const item = { severity: 1, message: "Cannot find name 'x'.", line: 2, character: 4, endLine: 2, endCharacter: 5, source: "ts" };
const message = (over: Record<string, unknown> = {}) => ({ type: EDITOR_DIAGNOSTICS, key: KEY, uri: URI, items: [item], ...over });

test("a well-formed diagnostics message is read as it was sent", () => {
  assert.deepEqual(readEditorToApp(message()), { type: EDITOR_DIAGNOSTICS, key: KEY, uri: URI, items: [item] });
  assert.deepEqual(readEditorToApp(message({ items: [] })), { type: EDITOR_DIAGNOSTICS, key: KEY, uri: URI, items: [] });
});

test("a uri that is not a root id and a rel path is dropped", () => {
  const uris = [
    "file:///home/me/src/App.tsx", "/Users/me/App.tsx", "C:\\Users\\me\\App.tsx", "disk:///home/me/App.tsx",
    "disk://C:/Users/App.tsx", "disk://0123456789abcdef/", "disk://0123456789abcdef/src/../../etc/passwd",
    "disk://0123456789abcdef/src/%2E%2E/x", "disk://0123456789abcdef/a%2Fb", "disk://0123456789abcdef/a%5Cb",
    "disk://0123456789abcdef/a%00b", "disk://0123456789abcdef/%E0%A4%A", "disk://0123456789abcdef//x",
    `disk://0123456789abcdef/${"a/".repeat(2000)}b`, 42, null,
  ];
  assert.deepEqual(uris.filter((uri) => readEditorToApp(message({ uri })) !== null), []);
});

test("items of the wrong shape, or past the caps, drop the whole message", () => {
  const bad = [
    { ...item, severity: 0 }, { ...item, severity: 5 }, { ...item, severity: "1" }, { ...item, line: -1 },
    { ...item, character: 1.5 }, { ...item, endLine: -2 }, { ...item, message: 7 },
    { ...item, message: "x".repeat(MAX_MESSAGE + 1) }, { ...item, source: { html: "<b>" } }, null,
  ];
  assert.deepEqual(bad.filter((one) => readEditorToApp(message({ items: [one] })) !== null), []);
  assert.equal(readEditorToApp(message({ items: Array.from({ length: MAX_DIAGNOSTICS + 1 }, () => item) })), null);
  assert.equal(readEditorToApp(message({ items: "none" })), null);
  assert.equal(readEditorToApp(message({ key: "../secret" })), null);
});

test("only the fields the store shows are carried over", () => {
  const read = readEditorToApp(message({ items: [{ ...item, extra: "<img onerror>" }] }));
  assert.deepEqual(read && "items" in read ? Object.keys(read.items[0] ?? {}).sort() : [], Object.keys(item).sort());
});

test("the app may ask a file frame to show a 1-based line and column, nothing else", () => {
  assert.deepEqual(readAppToEditor({ type: EDITOR_REVEAL_LINE, line: 3, col: 5 }), { type: EDITOR_REVEAL_LINE, line: 3, col: 5 });
  const bad = [{ line: 0, col: 1 }, { line: 1, col: 0 }, { line: 1.5, col: 1 }, { line: "1", col: 1 }, { line: 1 }];
  assert.deepEqual(bad.filter((at) => readAppToEditor({ type: EDITOR_REVEAL_LINE, ...at }) !== null), []);
});

test("WB48: a parked frame's kept items arrive marked stale; anything but true means fresh", () => {
  assert.deepEqual(readEditorToApp(message({ stale: true })), { type: EDITOR_DIAGNOSTICS, key: KEY, uri: URI, items: [item], stale: true });
  assert.deepEqual(readEditorToApp(message({ stale: "yes" })), { type: EDITOR_DIAGNOSTICS, key: KEY, uri: URI, items: [item] });
});

test("WB47: the app tells a file frame whether its tab is the shown one, as a boolean only", () => {
  assert.deepEqual(readAppToEditor({ type: EDITOR_SHOWN, shown: false }), { type: EDITOR_SHOWN, shown: false });
  assert.deepEqual(readAppToEditor({ type: EDITOR_SHOWN, shown: true }), { type: EDITOR_SHOWN, shown: true });
  assert.equal(readAppToEditor({ type: EDITOR_SHOWN, shown: "false" }), null);
  assert.equal(readAppToEditor({ type: EDITOR_SHOWN }), null);
});
