// A search with no hit offers "Clear filters" only when a filter could be the
// reason: scope globs, open-editors-only, or a match flag that narrows hits.

import assert from "node:assert/strict";
import test from "node:test";

import { hasNarrowingFilters } from "../../src/features/search/model/resultModel.ts";

const none = { caseSensitive: false, wholeWord: false, regex: false, includeGlob: "", excludeGlob: "", openEditorsOnly: false };

test("no filter set means nothing to clear", () => {
  assert.equal(hasNarrowingFilters(none), false);
});

test("each narrowing option is detected", () => {
  for (const patch of [{ caseSensitive: true }, { wholeWord: true }, { regex: true }, { includeGlob: "*a*" }, { excludeGlob: "x" }, { openEditorsOnly: true }]) {
    assert.equal(hasNarrowingFilters({ ...none, ...patch }), true, JSON.stringify(patch));
  }
});

test("a blank-only glob is not a filter", () => {
  assert.equal(hasNarrowingFilters({ ...none, includeGlob: "  " }), false);
});
