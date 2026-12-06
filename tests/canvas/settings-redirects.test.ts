// HC60: Preferences split into Appearance, Motion, Editing and Privacy. Every link
// saved before the split — ?settings=preferences#<anchor>, a stored home button,
// the ⋯ menu — must still land on the row it named, now in its new section.

import assert from "node:assert/strict";
import test from "node:test";

import { findSection, SETTINGS_SECTIONS } from "@/features/settings/model/sections";
import { readSettingsDeepLink } from "@/features/settings/model/settingsDeepLink";
import { resolveSettingsTarget } from "@/features/settings/model/settingsRedirects";

// The 20 anchors Preferences carried at 5c741003a, and the section each moved to.
const MOVED: Record<string, string> = {
  appearance: "appearance", style: "appearance", color: "appearance", layout: "appearance",
  backgrounds: "appearance", "theme-tokens": "appearance", "theme-json": "appearance",
  "appearance-backup": "appearance", about: "appearance",
  "motion-page": "motion", "motion-overlay": "motion", "motion-speed": "motion",
  "motion-easing": "motion", "motion-press": "motion", "motion-drag": "motion",
  "input-options": "editing", accessibility: "editing", "language-time": "editing", "desktop-app": "editing",
  privacy: "privacy",
};

test("every old Preferences anchor resolves to the section that now owns it", () => {
  for (const [anchor, section] of Object.entries(MOVED)) {
    assert.deepEqual(resolveSettingsTarget("preferences", anchor), { section, anchor }, anchor);
    const owner = findSection(section);
    assert.ok(owner?.anchors.some((candidate) => candidate.id === anchor), `${section} does not list ${anchor}`);
  }
});

test("a bare preferences link opens Appearance", () => {
  assert.deepEqual(resolveSettingsTarget("preferences"), { section: "appearance" });
  assert.deepEqual(readSettingsDeepLink({ search: "?settings=preferences", hash: "" }), { section: "appearance" });
});

test("an old deep link with an anchor lands on the anchor's new section", () => {
  assert.deepEqual(readSettingsDeepLink({ search: "?settings=preferences", hash: "#motion-speed" }), { section: "motion", anchor: "motion-speed" });
  assert.deepEqual(readSettingsDeepLink({ search: "?settings=preferences", hash: "#privacy" }), { section: "privacy", anchor: "privacy" });
});

test("a legacy link naming an unknown anchor still opens the default section", () => {
  assert.deepEqual(resolveSettingsTarget("preferences", "nope"), { section: "appearance" });
});

test("current ids pass through unchanged and unknown ids resolve to nothing", () => {
  assert.deepEqual(resolveSettingsTarget("profile", "sessions"), { section: "profile", anchor: "sessions" });
  assert.deepEqual(resolveSettingsTarget("profile", "motion-speed"), { section: "profile" });
  assert.equal(resolveSettingsTarget("nope"), null);
  assert.equal(SETTINGS_SECTIONS.some((section) => section.id === ("preferences" as string)), false);
});
