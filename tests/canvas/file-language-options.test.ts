// WB18/WB19 (ruling 2026-12-14 workbench): the files edition's language services never reach the
// network, and the TS import errors the worker cannot judge are dropped through one named constant.
import assert from "node:assert/strict";
import test from "node:test";

import {
  IGNORED_TS_CODES, JSON_OPTIONS, TS_COMPILER_OPTIONS, TS_DIAGNOSTICS_OPTIONS,
} from "../../src/editor-client/fileLanguageOptions.ts";

test("WB18: JSON validates, never fetches a schema, and starts with no schema", () => {
  assert.equal(JSON_OPTIONS.validate, true);
  assert.equal(JSON_OPTIONS.enableSchemaRequest, false);
  assert.deepEqual(JSON_OPTIONS.schemas, []);
});

test("WB18: TS is given no extra libs, so nothing is fetched or acquired for it", () => {
  assert.equal("extraLibs" in TS_COMPILER_OPTIONS, false);
  assert.equal("extraLibs" in TS_DIAGNOSTICS_OPTIONS, false);
  assert.equal(TS_COMPILER_OPTIONS.noLib, undefined, "the worker's bundled lib.d.ts stays on");
});

test("WB19: exactly the module-not-found codes are ignored, through the one constant", () => {
  assert.deepEqual([...IGNORED_TS_CODES], [2307, 2792]);
  assert.deepEqual(TS_DIAGNOSTICS_OPTIONS.diagnosticCodesToIgnore, [...IGNORED_TS_CODES]);
  assert.equal(TS_DIAGNOSTICS_OPTIONS.noSemanticValidation, false);
  assert.equal(TS_DIAGNOSTICS_OPTIONS.noSyntaxValidation, false);
});

test("a .tsx with no tsconfig parses JSX without asking for a React runtime it cannot find", () => {
  assert.equal(TS_COMPILER_OPTIONS.jsx, 1, "Preserve: ReactJSX reports 2875 for the missing react/jsx-runtime");
  assert.equal(TS_COMPILER_OPTIONS.allowJs, true);
  assert.equal(TS_COMPILER_OPTIONS.allowNonTsExtensions, true);
});

test("WB56: TS checks only the attached model, semantics stay on, and the stale-marker trade is written down", async () => {
  assert.equal(TS_DIAGNOSTICS_OPTIONS.onlyVisible, true);
  assert.equal(TS_DIAGNOSTICS_OPTIONS.noSemanticValidation, false);
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../../src/editor-client/fileLanguageOptions.ts", import.meta.url), "utf8");
  assert.match(source, /Caveat:[^\n]*\n?[^\n]*stale/);
});
