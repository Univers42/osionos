// The programs on this computer on the Apps desktop (ruling apps-os AO109–AO120): the page holds
// ids and names, starts a program by its id, searches by a word's start, keeps hidden ones off
// the shelf, and words the desktop's refusals.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { addSystemProgram, connectSystemApps, launchSystemApp, shownSystemApps, systemAppRefusal, useSystemAppsStore, type SystemApp, type SystemAppsBridge, type SystemAppsView } from "@/features/marketplace/model/systemApps";
import { SystemAppTile } from "@/widgets/apps-desktop/ui/SystemAppTile";

const app = (name: string, extra: Partial<SystemApp> = {}): SystemApp => ({ id: `d${name.length.toString(16).padStart(16, "0")}`, name, kind: "desktop", source: "system", hidden: false, missing: false, removable: false, ...extra });

function bridge(view: SystemAppsView) {
  const calls: unknown[][] = [];
  let changed: ((v: SystemAppsView) => void) | null = null;
  const fake: SystemAppsBridge = {
    list: async () => view,
    icon: async () => null,
    launch: async (id) => { calls.push(["launch", id]); return id === "gone" ? { ok: false, reason: "gone" } : { ok: true }; },
    hide: async (id, hidden) => { calls.push(["hide", id, hidden]); return { ok: true }; },
    addProgram: async (...args: unknown[]) => { calls.push(["addProgram", ...args]); return { ok: false, reason: "canceled" }; },
    addFolder: async () => ({ ok: true }),
    remove: async () => ({ ok: true }),
    onChange: (listener) => { changed = listener; return () => {}; },
  };
  return { scope: { osionosDesktop: { systemApps: fake } }, calls, change: (v: SystemAppsView) => changed?.(v) };
}

test("a search matches a word's start, and a hidden program stays off the shelf", () => {
  const apps = [app("Visual Studio Code"), app("Firefox Web Browser"), app("Steam", { hidden: true }), app("gnome-terminal")];
  assert.deepEqual(shownSystemApps(apps, "").map((a) => a.name), ["Visual Studio Code", "Firefox Web Browser", "gnome-terminal"]);
  assert.deepEqual(shownSystemApps(apps, "code").map((a) => a.name), ["Visual Studio Code"]);
  assert.deepEqual(shownSystemApps(apps, "term").map((a) => a.name), ["gnome-terminal"]);
  assert.deepEqual(shownSystemApps(apps, "rowser").map((a) => a.name), [], "the middle of a word is not a match");
  assert.deepEqual(shownSystemApps(apps, "steam"), []);
});

test("the store shows the desktop's list, then its change; a launch sends the id and a refusal is worded", async () => {
  const fake = bridge({ apps: [app("Alpha")], folders: [], programs: [] });
  assert.equal(connectSystemApps(fake.scope), true);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(useSystemAppsStore.getState().view?.apps.map((a) => a.name), ["Alpha"]);
  fake.change({ apps: [app("Alpha"), app("Beta")], folders: [], programs: [] });
  assert.equal(useSystemAppsStore.getState().view?.apps.length, 2);
  assert.equal(await launchSystemApp("d1", fake.scope), true);
  assert.equal(await launchSystemApp("gone", fake.scope), false);
  assert.equal(useSystemAppsStore.getState().refusal, systemAppRefusal("gone"));
  assert.equal(await addSystemProgram(fake.scope), false);
  assert.equal(useSystemAppsStore.getState().refusal, null, "a canceled dialog is no refusal");
  assert.deepEqual(fake.calls, [["launch", "d1"], ["launch", "gone"], ["addProgram"]], "adding sends nothing: the desktop asks its own dialog (AO111)");
  assert.equal(connectSystemApps({}), false);
});

test("a tile is a button with the program's name, its letter until the icon arrives, and a way off the shelf", () => {
  const html = renderToStaticMarkup(React.createElement(SystemAppTile, { app: app("Blender") }));
  assert.match(html, /<button[^>]*>.*Blender/su);
  assert.match(html, />B</u);
  assert.match(html, /aria-label="Blender: hide from apps"/u);
  const added = renderToStaticMarkup(React.createElement(SystemAppTile, { app: app("Tool", { source: "added", removable: true, missing: true }) }));
  assert.match(added, /disabled=""/u);
  assert.match(added, /aria-label="Tool: remove from your path"/u);
});
