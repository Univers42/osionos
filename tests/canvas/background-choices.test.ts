/**
 * The picker's catalogue (H3): every offered background passes the bridge's closed union for
 * the scope it is offered in, so a pick can never be one the server refuses.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { validateBackground } from "../../scripts/bridge-background-rules.mjs";
import {
  backgroundLabel, clearChoices, colourChoices, currentLabel, isSameBackground, patternChoices,
} from "@/features/backgrounds/model/backgroundChoices";

test("every pattern is offered once and validates in every scope", () => {
  const choices = patternChoices("blue");
  assert.equal(choices.length, 32);
  assert.equal(new Set(choices.map((choice) => choice.background.kind === "pattern" && choice.background.id)).size, 32);
  assert.equal(new Set(choices.map((choice) => choice.label)).size, 32, "a tile's label is its key and accessible name");
  for (const choice of choices) {
    assert.equal(choice.background.kind === "pattern" && choice.background.fg, "blue");
    for (const scope of ["page", "workspace", "messenger", "sidebar"] as const) {
      assert.ok(validateBackground(choice.background, scope).ok, `${choice.label} in ${scope}`);
    }
  }
});

test("colours offer every palette solid and gradients, all valid", () => {
  const choices = colourChoices();
  assert.equal(choices.filter((choice) => choice.background.kind === "solid").length, 10);
  assert.ok(choices.some((choice) => choice.background.kind === "gradient"));
  for (const choice of choices) assert.ok(validateBackground(choice.background, "sidebar").ok, choice.label);
});

test("sameness is by value, and labels name the choice", () => {
  assert.ok(isSameBackground({ kind: "solid", token: "red" }, { kind: "solid", token: "red" }));
  assert.ok(!isSameBackground({ kind: "solid", token: "red" }, null));
  assert.ok(isSameBackground(null, null));
  assert.equal(backgroundLabel({ kind: "pattern", id: "hero-bamboo" }), "Bamboo pattern");
  assert.equal(backgroundLabel({ kind: "pattern", id: "geo-triangles" }), "Geometric triangles pattern");
  assert.equal(backgroundLabel({ kind: "solid", token: "red" }), "Red");
  assert.equal(backgroundLabel({ kind: "gradient", from: "pink", to: "orange" }), "Pink to orange");
  assert.equal(backgroundLabel({ kind: "media", mediaId: "/api/media/uploads/x" }), "Uploaded image");
  assert.equal(backgroundLabel({ kind: "unsplash", id: "a", url: "u", credit: { name: "Ada", username: "ada" } }), "Photo by Ada");
  assert.equal(backgroundLabel(null), "None");
});

// The removal defect (2026-12-06): Remove sent null, which on a page means "inherit", and was
// disabled while a page showed the workspace default, so that default could not be removed.
test("a page offers None (an explicit none that beats the default) and Use workspace default (null)", () => {
  const dots = { kind: "pattern", id: "hero-polka-dots" } as const;
  const inheriting = clearChoices("page", null);
  assert.deepEqual(inheriting.map(({ label, background, pressed }) => [label, background, pressed]), [
    ["None", { kind: "none" }, false],
    ["Use workspace default", null, true],
  ]);
  for (const choice of inheriting) assert.ok(choice.background === null || validateBackground(choice.background, "page").ok);
  assert.deepEqual(clearChoices("page", { kind: "none" }).map((choice) => choice.pressed), [true, false]);
  assert.deepEqual(clearChoices("page", dots).map((choice) => choice.pressed), [false, false]);
});

test("workspace scopes inherit nothing, so they offer None alone and it clears the scope", () => {
  for (const scope of ["workspace", "messenger", "sidebar"] as const) {
    assert.deepEqual(clearChoices(scope, null).map(({ label, background, pressed }) => [label, background, pressed]), [["None", null, true]]);
    assert.deepEqual(clearChoices(scope, { kind: "none" }).map((choice) => choice.pressed), [true]);
    assert.deepEqual(clearChoices(scope, { kind: "solid", token: "red" }).map((choice) => choice.pressed), [false]);
  }
});

test("a page that inherits names the default it shows", () => {
  assert.equal(currentLabel("page", null, { kind: "solid", token: "red" }), "Workspace default (Red)");
  assert.equal(currentLabel("page", null, null), "Workspace default (None)");
  assert.equal(currentLabel("page", { kind: "none" }, { kind: "solid", token: "red" }), "None");
  assert.equal(currentLabel("sidebar", null, null), "None");
  assert.equal(currentLabel("page", { kind: "solid", token: "blue" }, null), "Blue");
});
