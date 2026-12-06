/**
 * The picker's catalogue (H3): every offered background passes the bridge's closed union for
 * the scope it is offered in, so a pick can never be one the server refuses.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { validateBackground } from "../../scripts/bridge-background-rules.mjs";
import {
  backgroundLabel, colourChoices, isSameBackground, patternChoices,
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
