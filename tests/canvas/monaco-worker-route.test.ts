// WB17 (ruling 2026-12-14 workbench): one MonacoEnvironment routes every label Monaco asks a worker
// for — the language services' own workers, the editor worker for the rest.
import assert from "node:assert/strict";
import test from "node:test";

import { workerKindFor } from "../../src/features/ide/model/monacoWorkerRoute.ts";

test("WB17: each language label gets its own service's worker", () => {
  assert.equal(workerKindFor("json"), "json");
  for (const label of ["typescript", "javascript"]) assert.equal(workerKindFor(label), "typescript", label);
  for (const label of ["css", "scss", "less"]) assert.equal(workerKindFor(label), "css", label);
  for (const label of ["html", "handlebars", "razor"]) assert.equal(workerKindFor(label), "html", label);
});

test("WB17: any other label, and none, gets the editor worker", () => {
  for (const label of ["editorWorkerService", "python", "", "JSON", "toString", "__proto__"]) assert.equal(workerKindFor(label), "editor", label);
});
