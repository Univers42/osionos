// The settings save model: a change applies at once and an Undo toast takes it back (HC59).
// Undo restores the whole preference record in one write, never a partial one.

import assert from "node:assert/strict";
import test from "node:test";

import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import { offerUndo, UNDO_WINDOW_MS } from "@/shared/lib/undo/undoToast";
import { resetPreferencesWithUndo } from "@/features/settings/preferences/resetPreferencesWithUndo";
import { useUserPreferencesStore } from "@/store/settings/useUserPreferencesStore";
import type { UserPreferences } from "@/store/settings/types";

type Pushed = { kind: string; title: string; durationMs?: number; action?: { label: string; onClick: () => void } };

function captureToasts(): Pushed[] {
  const pushed: Pushed[] = [];
  useToastStore.setState({ push: (toast: Pushed) => void pushed.push(toast) } as never);
  return pushed;
}

test("offerUndo pushes one info toast whose Undo action runs the given undo", () => {
  const pushed = captureToasts();
  let undone = 0;
  offerUndo("Appearance reset", () => { undone += 1; });
  assert.equal(pushed.length, 1);
  assert.deepEqual({ ...pushed[0], action: pushed[0].action?.label }, { kind: "info", title: "Appearance reset", durationMs: UNDO_WINDOW_MS, action: "Undo" });
  pushed[0].action?.onClick();
  assert.equal(undone, 1);
});

const SAVED: UserPreferences = {
  userId: "u1", theme: "dark", language: "fr", weekStart: "monday", dateFormat: "DD/MM/YYYY", timezone: "Europe/Paris",
  autoTimezone: false, numberFormat: "fr-FR", enterAddsNewline: true, cookies: { mode: "essential" },
  privacy: { viewHistory: false }, desktop: { openLinks: "app" }, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-02-01T00:00:00Z",
};

test("resetting preferences applies at once; Undo writes every saved setting back in one update", async () => {
  const pushed = captureToasts();
  const resets: string[] = [];
  const updates: Array<Partial<UserPreferences>> = [];
  useUserPreferencesStore.setState({
    data: SAVED,
    reset: async (userId: string) => { resets.push(userId); },
    update: (patch: Partial<UserPreferences>) => { updates.push(patch); },
  } as never);

  await resetPreferencesWithUndo("u1");
  assert.deepEqual(resets, ["u1"]);
  assert.equal(pushed[0]?.title, "Preferences reset");

  pushed[0].action?.onClick();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(updates.length, 1);
  const { userId: _userId, createdAt: _createdAt, updatedAt: _updatedAt, ...settings } = SAVED;
  assert.deepEqual(updates[0], settings);
});

test("with nothing loaded there is nothing to undo, so no toast", async () => {
  const pushed = captureToasts();
  useUserPreferencesStore.setState({ data: null, reset: async () => undefined } as never);
  await resetPreferencesWithUndo("u1");
  assert.equal(pushed.length, 0);
});
