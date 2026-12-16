// WB73 (workbench amendment 4): TS/JS Problems ship off on every platform, behind a device-local
// setting. A tab tells its frame in EDITOR_OPEN; the frame loads the TS service only then.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { EDITOR_OPEN, readAppToEditor } from "../../src/features/machines/model/editorFrameProtocol.ts";
import { useUIStore } from "../../src/shared/config/uiStore.ts";

test("WB73: the setting is off until the user turns it on", () => {
  assert.equal(useUIStore.getState().tsProblems, false);
  useUIStore.getState().setTsProblems(true);
  assert.equal(useUIStore.getState().tsProblems, true);
  useUIStore.getState().setTsProblems(false);
});

test("WB73: EDITOR_OPEN carries the TS switch only as true; anything else but absent is refused", () => {
  const key = "k".repeat(16);
  assert.deepEqual(readAppToEditor({ type: EDITOR_OPEN, key, ts: true }), { type: EDITOR_OPEN, key, ts: true });
  assert.deepEqual(readAppToEditor({ type: EDITOR_OPEN, key }), { type: EDITOR_OPEN, key });
  for (const bad of [false, "true", 1, null]) assert.equal(readAppToEditor({ type: EDITOR_OPEN, key, ts: bad }), null, String(bad));
});

// Caveat: source-text checks; an import spelled through another module would pass them. The files
// smoke's worker list (no TS worker with the setting off) is the runtime proof.
test("WB73: the TS service loads only through the frame's switch, never with the other languages", async () => {
  const source = (name: string) => readFile(new URL(`../../src/editor-client/${name}`, import.meta.url), "utf8");
  assert.doesNotMatch(await source("fileLanguages.ts"), /fileTsService|typescript\/register/);
  assert.match(await source("fileTsSwitch.ts"), /import\("\.\/fileTsService"\)/);
  const { tsProblems } = await import("../../src/editor-client/fileTsSwitch.ts");
  assert.equal(tsProblems.on(), false);
});
