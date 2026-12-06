// HC58: the Preferences split moved rows, not data. State saved before it, under the
// keys and in the shape 5c741003a wrote, must load unchanged into the stores the new
// Appearance, Motion, Editing and Privacy sections read: no key renamed, no field
// reshaped, no value reset to a default.

import assert from "node:assert/strict";
import test from "node:test";

import "./support/memory-local-storage.ts";

// The keys are literals on purpose: a renamed key must fail here, not follow along.
const PREFERENCES_KEY = "osionos:settings:preferences";
const APPEARANCE_KEY = "osionos:appearance";

// A Preferences record as the old single panel saved it, every field off its default.
const SAVED_PREFERENCES = {
  userId: "user-legacy",
  theme: "dark",
  language: "fr-FR",
  weekStart: "sunday",
  dateFormat: "DD/MM/YYYY",
  timezone: "Europe/Paris",
  autoTimezone: false,
  numberFormat: "fr-FR",
  enterAddsNewline: true,
  cookies: { mode: "necessary" },
  privacy: { viewHistory: false, profileDiscoverability: false, textDirectionControls: true },
  desktop: { openOnStart: "home" },
  createdAt: "2026-10-01T09:00:00.000Z",
  updatedAt: "2026-11-30T18:30:00.000Z",
};

// Appearance and Motion axes as the old panel stored them, off their defaults.
const SAVED_APPEARANCE = {
  accent: "violet", density: "compact", radius: "round", uiScale: "large",
  motion: "reduce", pageTransition: "slide", overlayTransition: "zoom",
  motionSpeed: "slow", easing: "bouncy", pressFeedback: "squish", dragMotion: "line",
};

localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ state: { data: SAVED_PREFERENCES }, version: 0 }));
localStorage.setItem(APPEARANCE_KEY, JSON.stringify(SAVED_APPEARANCE));
Object.defineProperty(globalThis, "window", { configurable: true, value: globalThis });

const { useUserPreferencesStore } = await import("@/store/settings/useUserPreferencesStore");
const { readStoredAppearance } = await import("@/shared/config/theme");

test("a Preferences record saved before the split loads whole", async () => {
  assert.deepEqual(useUserPreferencesStore.getState().data, SAVED_PREFERENCES);
  // Hydration with no server (the local-only path) keeps the saved record, not a default one.
  await useUserPreferencesStore.getState().hydrate(SAVED_PREFERENCES.userId);
  assert.deepEqual(useUserPreferencesStore.getState().data, SAVED_PREFERENCES);
});

test("the Editing and Privacy sections read the saved values", () => {
  const data = useUserPreferencesStore.getState().data;
  assert.ok(data);
  // Editing: the fields EditingPanel.tsx reads.
  assert.equal(data.enterAddsNewline, true);
  assert.equal(data.numberFormat, "fr-FR");
  assert.equal(data.weekStart, "sunday");
  assert.equal(data.dateFormat, "DD/MM/YYYY");
  assert.equal(data.autoTimezone, false);
  assert.equal(data.timezone, "Europe/Paris");
  assert.equal(data.privacy.textDirectionControls, true);
  assert.equal(data.desktop.openOnStart, "home");
  // Privacy: the fields PrivacyPanel.tsx reads.
  assert.equal(data.privacy.viewHistory, false);
  assert.equal(data.privacy.profileDiscoverability, false);
  assert.equal(data.cookies.mode, "necessary");
});

test("Appearance and Motion axes saved before the split load unchanged", () => {
  const appearance = readStoredAppearance();
  for (const [axis, value] of Object.entries(SAVED_APPEARANCE)) {
    assert.equal(appearance[axis as keyof typeof appearance], value, axis);
  }
});

test("loading writes nothing back under a new key", () => {
  const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index));
  assert.deepEqual(keys.filter((key) => key?.startsWith("osionos:")).sort(), [APPEARANCE_KEY, PREFERENCES_KEY]);
});
