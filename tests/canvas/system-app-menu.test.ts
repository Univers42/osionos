/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   system-app-menu.test.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// A program's menu on the Apps desktop (ruling OR11, OR15): "Opens as…" asks main's own box (the
// page sends the id, never a web address), the shelf shows the answer from main's own push, and
// the menu says what the program keeps on disk. An older desktop keeps the tile's one corner button.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { canChooseOpensAs, chooseSystemAppOpensAs, connectSystemApps, systemAppStorage, useSystemAppsStore, type SystemApp, type SystemAppsBridge, type SystemAppsView } from "@/features/marketplace/model/systemApps";
import { SystemAppMenuRows, opensAsHint } from "@/widgets/apps-desktop/ui/SystemAppMenu";
import { SystemAppTile } from "@/widgets/apps-desktop/ui/SystemAppTile";

const WEB = { kind: "web", origin: "https://www.figma.com", appId: "program-0123456789ab" } as const;
const app = (name: string, extra: Partial<SystemApp> = {}): SystemApp => ({ id: "d0000000000000001", name, kind: "desktop", source: "system", hidden: false, missing: false, removable: false, ...extra });

function newer(answers: { opensAs?: unknown; storage?: unknown } = {}) {
  const calls: unknown[][] = [];
  const view: SystemAppsView = { apps: [app("Figma", { opensAs: WEB })], folders: [], programs: [] };
  let push: (view: SystemAppsView) => void = () => undefined;
  const systemApps = {
    list: async () => { calls.push(["list"]); return { ...view, apps: [app("Figma")] }; },
    onChange: (listener: (view: SystemAppsView) => void) => { push = listener; return () => undefined; },
    // Main sends systemApps:changed before it answers a choice (desktop-system-apps.js `after`).
    chooseOpensAs: async (id: string) => {
      calls.push(["chooseOpensAs", id]);
      const answer = answers.opensAs ?? { ok: true, opensAs: WEB };
      if ((answer as { ok?: boolean }).ok) push(view);
      return answer;
    },
    storageOf: async (id: string) => { calls.push(["storageOf", id]); return answers.storage ?? { ok: true, bytes: 13_107_200 }; },
  } as unknown as SystemAppsBridge;
  return { scope: { osionosDesktop: { systemApps } }, calls };
}

test("an older desktop keeps the tile's one corner button; a newer one gets a named menu button", () => {
  const older = renderToStaticMarkup(React.createElement(SystemAppTile, { app: app("Blender") }));
  assert.match(older, /aria-label="Blender: hide from apps"/u);
  assert.doesNotMatch(older, /aria-haspopup/u);
  const scope = globalThis as { osionosDesktop?: unknown };
  scope.osionosDesktop = newer().scope.osionosDesktop;
  try {
    const html = renderToStaticMarkup(React.createElement(SystemAppTile, { app: app("Blender") }));
    assert.match(html, /<button[^>]*aria-label="Blender: more"[^>]*aria-haspopup="menu"[^>]*aria-expanded="false"/u);
    assert.doesNotMatch(html, /hide from apps/u, "the way off the shelf moved into the menu");
  } finally {
    delete scope.osionosDesktop;
  }
});

test("the menu's rows are named menu items: how it opens, and the way off the shelf", () => {
  const html = renderToStaticMarkup(React.createElement(SystemAppMenuRows, { app: app("Figma", { opensAs: WEB }), bytes: 13_107_200, onClose: () => undefined }));
  assert.match(html, /role="menuitem"[^>]*>.*Opens as….*www\.figma\.com · 12\.5 MB on this computer/su);
  assert.match(html, /role="menuitem"[^>]*>.*Hide from Apps/su);
  const added = renderToStaticMarkup(React.createElement(SystemAppMenuRows, { app: app("Tool", { removable: true }), bytes: null, onClose: () => undefined }));
  assert.match(added, /Opens as….*A program/su);
  assert.match(added, /Remove from your path/u);
});

test("the hint says how the program opens; a web address main did not mint is never shown", () => {
  assert.equal(opensAsHint(app("Kate"), null), "A program");
  assert.equal(opensAsHint(app("Figma", { opensAs: WEB }), null), "www.figma.com");
  assert.equal(opensAsHint(app("Figma", { opensAs: WEB }), 2048), "www.figma.com · 2 KB on this computer");
  assert.equal(opensAsHint(app("Bad", { opensAs: { ...WEB, origin: "http://www.figma.com" } as never }), null), "A program");
});

test("Opens as… sends the id only; the shelf shows main's push without a second read; a closed box reads nothing", async () => {
  const fake = newer();
  assert.equal(canChooseOpensAs(fake.scope), true);
  assert.equal(canChooseOpensAs({ osionosDesktop: { systemApps: {} as SystemAppsBridge } }), false);
  assert.equal(connectSystemApps(fake.scope), true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(useSystemAppsStore.getState().view?.apps[0]?.opensAs, undefined);
  fake.calls.length = 0;
  assert.equal((await chooseSystemAppOpensAs("d0000000000000001", fake.scope)).ok, true);
  assert.deepEqual(fake.calls, [["chooseOpensAs", "d0000000000000001"]], "a list would make main rescan every folder (F11)");
  assert.equal(useSystemAppsStore.getState().view?.apps[0]?.opensAs?.kind, "web", "the shelf shows the new way");

  const closed = newer({ opensAs: { ok: false, reason: "cancelled" } });
  connectSystemApps(closed.scope);
  closed.calls.length = 0;
  assert.equal((await chooseSystemAppOpensAs("d0000000000000001", closed.scope)).ok, false);
  assert.deepEqual(closed.calls, [["chooseOpensAs", "d0000000000000001"]]);
  assert.equal(useSystemAppsStore.getState().refusal, null, "a closed box is no refusal");
});

test("disk use is a byte count main gave, or nothing", async () => {
  assert.equal(await systemAppStorage("d1", newer().scope), 13_107_200);
  assert.equal(await systemAppStorage("d1", newer({ storage: { ok: true, bytes: -1 } }).scope), null);
  assert.equal(await systemAppStorage("d1", newer({ storage: { ok: true, bytes: "9" } }).scope), null);
  assert.equal(await systemAppStorage("d1", newer({ storage: { ok: false, reason: "unknown_app" } }).scope), null);
  assert.equal(await systemAppStorage("d1", {}), null, "an older desktop cannot say");
});
