// The Update button in the desktop app hands the update to the shell (asap desktop-update-ipc.js):
// it reports a check, installs only the version the check named, and keeps its browser route.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { checkNotice, desktopUpdater, installNotice, progressLabel } from "../../src/widgets/top-bar/model/desktopUpdate.ts";

test("a check says why nothing happens, or gives way to the install", () => {
  assert.deepEqual(checkNotice({ supported: false, reason: "This copy comes from the Microsoft Store, which updates it." }),
    { kind: "info", title: "This copy cannot update itself", description: "This copy comes from the Microsoft Store, which updates it." });
  assert.equal(checkNotice({ supported: true, current: "0.6.105", error: "Could not reach GitHub" })?.kind, "error");
  assert.deepEqual(checkNotice({ supported: true, current: "0.6.106", latest: "0.6.106", available: false }), { kind: "success", title: "ASAP Local 0.6.106 is up to date" });
  assert.equal(checkNotice({ supported: true, current: "0.6.105", latest: "0.6.106", available: true }), null);
});

test("an install answer is shown, except a cancel", () => {
  assert.equal(installNotice({ ok: false, cancelled: true }, "0.6.106"), null);
  assert.deepEqual(installNotice({ ok: false, error: "nothing was installed" }, "0.6.106"), { kind: "error", title: "The update did not install", description: "nothing was installed" });
  assert.equal(installNotice({ ok: true }, "0.6.106")?.title, "Restarting into ASAP Local 0.6.106…");
});

test("the label follows the download, then the install", () => {
  assert.equal(progressLabel(null), "Update");
  assert.equal(progressLabel({ phase: "download", percent: 42 }), "Updating 42%");
  assert.equal(progressLabel({ phase: "download", percent: null }), "Downloading…");
  assert.equal(progressLabel({ phase: "install", percent: null }), "Installing…");
});

test("the updater exists only where the shell exposes one", () => {
  const g = globalThis as unknown as { osionosDesktop?: unknown };
  assert.equal(desktopUpdater(), null);
  g.osionosDesktop = { minimize() {}, toggleMaximize() {}, close() {} };
  try {
    assert.equal(desktopUpdater(), null, "a shell older than the updater");
    const update = { check: async () => ({ supported: false }), install: async () => ({ ok: false }), onProgress: () => () => {} };
    g.osionosDesktop = { minimize() {}, toggleMaximize() {}, close() {}, update };
    assert.equal(desktopUpdater(), update);
  } finally {
    delete g.osionosDesktop;
  }
});

test("the button installs the version its check named and keeps the browser's rebuild route", () => {
  const source = readFileSync("src/widgets/top-bar/ui/UpdateButton.tsx", "utf8");
  assert.match(source, /updater\.install\(state\.latest\)/);
  assert.match(source, /const updater = desktopUpdater\(\);\n\s+if \(updater\) \{\n\s+await updateApp\(updater\);\n\s+return;\n\s+\}\n\s+if \(await rebuildServerUp\(\)\)/);
});
