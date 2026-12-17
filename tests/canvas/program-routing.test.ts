/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   program-routing.test.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// The owner clicked a program in the Apps desktop and it never opened inside osionos: the tile and
// the card started it in its own window whatever the desktop could do. One route now decides, in
// order: a program the owner set to open as a web address opens that address's app tab; a desktop
// that holds programs opens a program tab; anything else starts its own window and says why, with
// a one-line offer where the owner has not turned programs inside on.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";

import { webOpensAs, type SystemAppsBridge } from "@/features/marketplace/model/systemApps";
import { chooseProgramsInside, programAvailability, useProgramNotice, type ProgramsBridge } from "@/shared/lib/programs/programBridge";
import { findOpenTab } from "@/widgets/workspace-grid/model/layoutTree";
import { openSystemProgram, programPageId, programTabId } from "@/widgets/workspace-grid/model/programTabActions";
import { appTabId, webTabPageId } from "@/widgets/workspace-grid/model/webTabActions";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import { openApp, programOpening } from "@/widgets/apps-desktop/model/openApp";

const FIGMA_ID = "program-0123456789ab";
const WEB = { kind: "web", origin: "https://www.figma.com", appId: FIGMA_ID };
const FIGMA = { id: "d00000000000000f1", name: "Figma", opensAs: WEB };

function programs(reply: { available: boolean; reason?: string }, extra: Partial<ProgramsBridge> = {}) {
  const calls: string[] = [];
  const bridge: ProgramsBridge = {
    available: async () => { calls.push("available"); return reply; },
    open: async (tabId) => { calls.push(`open ${tabId}`); return { ok: true }; },
    place: () => undefined,
    close: async () => ({ released: true }),
    onState: () => () => undefined,
    ...extra,
  };
  return { bridge, calls };
}

// launchSystemApp reads the desktop from the page's scope, as the tile does.
function withLaunch(run: (launched: string[]) => Promise<void>): Promise<void> {
  const launched: string[] = [];
  const systemApps = { launch: async (id: string) => { launched.push(id); return { ok: true }; } } as unknown as SystemAppsBridge;
  const scope = globalThis as { osionosDesktop?: unknown };
  scope.osionosDesktop = { systemApps };
  useProgramNotice.setState({ notice: null });
  return run(launched).finally(() => { delete scope.osionosDesktop; });
}

const closePage = (pageId: string) => useWorkspaceLayout.getState().closeTabsForPages(new Set([pageId]));
const appTab = () => findOpenTab(useWorkspaceLayout.getState().root, webTabPageId(appTabId(FIGMA_ID)));

test("a program set to open as a web address opens that address's app tab, never the program", () => withLaunch(async (launched) => {
  const fake = programs({ available: true });
  assert.deepEqual(await openSystemProgram(FIGMA, fake.bridge, { appTabs: true, os: "linux" }), { how: "web" });
  const found = appTab();
  assert.equal(found?.tab.kind, "browser");
  assert.equal(found?.tab.appId, FIGMA_ID);
  assert.equal(found?.tab.url, "https://www.figma.com");
  assert.equal(found?.tab.homeOrigin, "https://www.figma.com");
  assert.equal(found?.tab.title, "Figma");
  assert.deepEqual(fake.calls, [], "the program desktop is not even asked");
  assert.deepEqual(launched, []);
  closePage(webTabPageId(appTabId(FIGMA_ID)));
}));

test("on a desktop without app tabs, a program set to a web address takes the program route", () => withLaunch(async (launched) => {
  const fake = programs({ available: true });
  assert.deepEqual(await openSystemProgram(FIGMA, fake.bridge, { appTabs: false, os: "linux" }), { how: "tab" });
  assert.deepEqual(fake.calls, ["available", `open ${programTabId(FIGMA.id)}`]);
  assert.equal(appTab(), null);
  assert.deepEqual(launched, []);
  closePage(programPageId(programTabId(FIGMA.id)));
}));

test("an address that is not an https origin, or an app id main did not mint, is ignored", async () => {
  for (const bad of [
    { ...WEB, origin: "http://www.figma.com" },
    { ...WEB, origin: "https://www.figma.com/files" },
    { ...WEB, origin: "javascript:alert(1)" },
    { ...WEB, appId: "program-XYZ" },
    { ...WEB, appId: "11111111-2222-4333-8444-555555555555" },
    { ...WEB, kind: "program" },
    "https://www.figma.com",
    null,
  ]) assert.equal(webOpensAs(bad), null, JSON.stringify(bad));
  assert.deepEqual(webOpensAs(WEB), { origin: "https://www.figma.com", appId: FIGMA_ID });
  await withLaunch(async () => {
    const fake = programs({ available: true });
    assert.deepEqual(await openSystemProgram({ ...FIGMA, opensAs: { ...WEB, origin: "http://www.figma.com" } }, fake.bridge, { appTabs: true, os: "linux" }), { how: "tab" });
    assert.equal(appTab(), null);
    closePage(programPageId(programTabId(FIGMA.id)));
  });
});

test("programs off on Linux: the program opens in its own window and the owner is offered programs inside", () => withLaunch(async (launched) => {
  const fake = programs({ available: false, reason: "off" }, { chooseOptIn: async () => ({ ok: true, on: true }) });
  assert.deepEqual(await openSystemProgram({ id: "d1", name: "Kate" }, fake.bridge, { appTabs: true, os: "linux" }), { how: "window", reason: "off" });
  assert.deepEqual(launched, ["d1"]);
  assert.deepEqual(useProgramNotice.getState().notice, { reason: "off", text: "Kate opened in its own window.", offer: true });
}));

test("programs off on a Mac says they are not offered here or off, and offers nothing; a desktop with no opt-in call offers nothing", () => withLaunch(async () => {
  const fake = programs({ available: false, reason: "off" }, { chooseOptIn: async () => ({ ok: true, on: true }) });
  assert.deepEqual(await openSystemProgram({ id: "d1", name: "Kate" }, fake.bridge, { os: "mac" }), { how: "window", reason: "not_linux" });
  assert.equal(useProgramNotice.getState().notice?.offer, false);
  assert.match(useProgramNotice.getState().notice?.text ?? "", /Kate opened in its own window: this computer does not offer programs inside a tab, or they are off in Settings\./u);
  const older = programs({ available: false, reason: "off" });
  await openSystemProgram({ id: "d1", name: "Kate" }, older.bridge, { os: "linux" });
  assert.equal(useProgramNotice.getState().notice?.offer, false);
  assert.match(useProgramNotice.getState().notice?.text ?? "", /Kate opened in its own window: programs inside a tab are off on this desktop\./u);
}));

test("every other reason is said plainly, an unknown one never raw, and a desktop with no program support says so", () => withLaunch(async (launched) => {
  const said = async (reason: string) => {
    await openSystemProgram({ id: "d1", name: "Kate" }, programs({ available: false, reason }).bridge, { os: "linux" });
    return useProgramNotice.getState().notice?.text ?? "";
  };
  assert.match(await said("wayland"), /Kate opened in its own window: ASAP cannot hold another program's window on a Wayland session\./u);
  assert.match(await said("wm_not_measured"), /only under KWin/u);
  const unknown = await said("zz_new_reason: /home/owner");
  assert.doesNotMatch(unknown, /zz_new_reason|\/home/u);
  assert.match(unknown, /Kate opened in its own window: ASAP cannot hold it inside a tab here\./u);
  await openSystemProgram({ id: "d1", name: "Kate" }, null, { os: "linux" });
  assert.match(useProgramNotice.getState().notice?.text ?? "", /this version of ASAP cannot hold programs inside a tab/u);
  assert.equal(launched.length, 4);
}));

test("a program that did not start says nothing about windows", async () => {
  const scope = globalThis as { osionosDesktop?: unknown };
  scope.osionosDesktop = { systemApps: { launch: async () => ({ ok: false, reason: "gone" }) } };
  useProgramNotice.setState({ notice: null });
  try {
    assert.deepEqual(await openSystemProgram({ id: "d1", name: "Kate" }, null, { os: "linux" }), { how: "window", reason: "old" });
    assert.equal(useProgramNotice.getState().notice, null);
  } finally {
    delete scope.osionosDesktop;
  }
});

test("off is asked again on every click (main answers it before loading X11); a yes is kept until the owner chooses again", async () => {
  let on = false;
  const fake = programs({ available: false, reason: "off" }, { chooseOptIn: async () => { on = !on; return { ok: true, on }; } });
  fake.bridge.available = async () => { fake.calls.push("available"); return on ? { available: true } : { available: false, reason: "off" }; };
  assert.deepEqual(await programAvailability(fake.bridge), { available: false, reason: "off" });
  assert.deepEqual(await programAvailability(fake.bridge), { available: false, reason: "off" });
  assert.equal(fake.calls.length, 2, "an opt-in edited by hand is seen on the next click");
  assert.equal(await chooseProgramsInside(fake.bridge), true);
  assert.deepEqual(await programAvailability(fake.bridge), { available: true, reason: "" });
  assert.deepEqual(await programAvailability(fake.bridge), { available: true, reason: "" });
  assert.equal(fake.calls.length, 3, "a yes is asked once");
  assert.equal(await chooseProgramsInside(fake.bridge), false);
  assert.deepEqual(await programAvailability(fake.bridge), { available: false, reason: "off" }, "choosing again forgets the kept yes");
  assert.equal(await chooseProgramsInside(programs({ available: false, reason: "off" }).bridge), null, "a desktop with no opt-in call");
  assert.equal(await chooseProgramsInside(programs({ available: false }, { chooseOptIn: async () => ({ ok: false }) }).bridge), null);
});

test("the tile and the card open a program through that route: a tab where the desktop holds programs", async () => {
  const launched: string[] = [];
  const fake = programs({ available: true });
  const scope = globalThis as { osionosDesktop?: unknown };
  scope.osionosDesktop = { systemApps: { launch: async (id: string) => { launched.push(id); return { ok: true }; } }, programs: fake.bridge };
  try {
    openApp(programOpening({ id: "d2", name: "Kate", missing: false }), { background: false, details: () => undefined });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(findOpenTab(useWorkspaceLayout.getState().root, programPageId(programTabId("d2")))?.tab.title, "Kate");
    assert.deepEqual(launched, [], "never its own window when the desktop can hold it");
    assert.deepEqual(programOpening({ id: "d2", name: "Kate", missing: true }), { kind: "nothing" });
  } finally {
    closePage(programPageId(programTabId("d2")));
    delete scope.osionosDesktop;
  }
});
