// U2 data flow step 1 (ruling 2026-12-14 workbench): a file frame turns Monaco's markers into the
// store's 0-based items, only from the language services, and within the message caps.
import assert from "node:assert/strict";
import test from "node:test";

import { isCheckedFile, markersToItems } from "../../src/editor-client/fileMarkers.ts";
import { MAX_DIAGNOSTICS, MAX_MESSAGE } from "../../src/features/machines/model/frameDiagnostics.ts";

const marker = (over: Record<string, unknown> = {}) => ({
  owner: "typescript", severity: 8, message: "Type 'string' is not assignable to type 'number'.",
  startLineNumber: 3, startColumn: 7, endLineNumber: 3, endColumn: 12, source: "ts", ...over,
});

test("a marker becomes a 0-based item with the LSP severity", () => {
  const severities = [8, 4, 2, 1].map((severity) => markersToItems([marker({ severity })])[0]?.severity);
  assert.deepEqual(severities, [1, 2, 3, 4]);
  assert.deepEqual(markersToItems([marker()])[0], {
    severity: 1, message: "Type 'string' is not assignable to type 'number'.",
    line: 2, character: 6, endLine: 2, endCharacter: 11, source: "ts",
  });
});

test("only the language services' markers are kept", () => {
  const owners = ["typescript", "javascript", "json", "css", "scss", "less", "html", "lsp", "breakpoints", ""];
  const kept = owners.filter((owner) => markersToItems([marker({ owner })]).length === 1);
  assert.deepEqual(kept, ["typescript", "javascript", "json", "css", "scss", "less", "html"]);
});

test("a file's items and each message stay inside the message caps", () => {
  const many = Array.from({ length: MAX_DIAGNOSTICS + 20 }, () => marker({ message: "x".repeat(MAX_MESSAGE + 50) }));
  const items = markersToItems(many);
  assert.equal(items.length, MAX_DIAGNOSTICS);
  assert.ok(items.every((item) => item.message.length === MAX_MESSAGE));
});

test("errors come first when a file has more markers than the cap", () => {
  const many = [...Array.from({ length: MAX_DIAGNOSTICS }, () => marker({ severity: 1 })), marker({ severity: 8 })];
  assert.equal(markersToItems(many)[0]?.severity, 1);
});

test("an indented Sass or JSON5 file is not checked by a service that would misread it", () => {
  assert.deepEqual(["a.sass", "b.json5", "c.SASS", "d.ts", "e.json", "f.scss"].map(isCheckedFile), [false, false, false, true, true, true]);
});
