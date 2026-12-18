// A program from this computer opened inside a tab (groot ruling PH1–PH12): where the desktop can
// hold one, a click opens a "program" tab and main is asked by tab id and program id; the pane
// says what it waits for or why the program is not in it; a tab that leaves by any path hands its
// program back; a program that exits takes its tab; a restored layout never brings one back.
// Where the desktop cannot hold one, the click starts the program in its own window as before.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import "./support/memory-local-storage.ts";

import type { SystemAppsBridge } from "@/features/marketplace/model/systemApps";
import { useProgramPhases, type ProgramOpening, type ProgramPhase, type ProgramsBridge } from "@/shared/lib/programs/programBridge";
import { ProgramPaneView } from "@/widgets/program-pane/ui/ProgramPane";
import { pruneUnrestorableTabs } from "@/widgets/workspace-grid/model/layoutSanitize";
import { tabToActivePage } from "@/widgets/workspace-grid/model/layoutSync";
import { collectPanes, findOpenTab, removedTabIds, type LayoutNode, type WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";
import { openSystemProgram, programPageId, programTabId } from "@/widgets/workspace-grid/model/programTabActions";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";

const KATE = { id: "d00000000000000a1", name: "Kate" };
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function programs({ available = true, answers, open }: { available?: boolean; answers?: { available: boolean; reason?: string }[]; open?: () => Promise<ProgramOpening> } = {}) {
  const calls: unknown[][] = [];
  let listener: ((change: { tabId: string; state: string; fixedSize?: boolean }) => void) | null = null;
  const bridge: ProgramsBridge = {
    available: async () => { calls.push(["available"]); return answers?.shift() ?? { available }; },
    open: async (tabId, appId) => { calls.push(["open", tabId, appId]); return open ? open() : { ok: true }; },
    place: (tabId, rect) => { calls.push(["place", tabId, rect]); },
    close: async (tabId) => { calls.push(["close", tabId]); return { released: true }; },
    onState: (fn) => { listener = fn; return () => { listener = null; }; },
  };
  return { bridge, calls, state: (tabId: string, state: string, extra: { fixedSize?: boolean } = {}) => listener?.({ tabId, state, ...extra }) };
}

const openTab = (appId: string) => findOpenTab(useWorkspaceLayout.getState().root, programPageId(programTabId(appId)));
const closeOpenTab = (appId: string) => {
  const found = openTab(appId);
  if (found) useWorkspaceLayout.getState().closeTab(found.paneId, found.tab.tabId);
};
const programTab = (tabId: string, title = "Kate"): WorkspaceTab => ({ tabId, pageId: programPageId(tabId), workspaceId: "", kind: "program", title, appId: KATE.id });
const pane = (tabs: WorkspaceTab[]): LayoutNode => ({ type: "pane", id: "pane-a", tabs, activeTabId: tabs[0]?.tabId ?? null });

test("where the desktop can hold a program, a click opens it in a focused tab of the focused pane and asks main by ids", async () => {
  const fake = programs();
  await openSystemProgram(KATE, fake.bridge);
  const found = openTab(KATE.id);
  const state = useWorkspaceLayout.getState();
  assert.equal(found?.tab.kind, "program");
  assert.equal(found?.tab.title, "Kate");
  assert.equal(found?.paneId, state.activePaneId);
  assert.equal(collectPanes(state.root).find((p) => p.id === state.activePaneId)?.activeTabId, programTabId(KATE.id));
  assert.deepEqual(fake.calls, [["available"], ["open", programTabId(KATE.id), KATE.id]]);
  assert.deepEqual(useProgramPhases.getState()[programTabId(KATE.id)], { phase: "held" });
  await openSystemProgram(KATE, fake.bridge);
  assert.equal(fake.calls.length, 2, "an open program's tab is focused, never started twice; a yes is asked once");
  closeOpenTab(KATE.id);
  await tick();
  assert.deepEqual(fake.calls.at(-1), ["close", programTabId(KATE.id)], "a tab that leaves hands its program back");
  assert.equal(useProgramPhases.getState()[programTabId(KATE.id)], undefined);
});

test("where it cannot (macOS, Windows, Wayland, no desktop), a click starts the program in its own window", async () => {
  const launched: string[] = [];
  const systemApps = { launch: async (id: string) => { launched.push(id); return { ok: true }; } } as unknown as SystemAppsBridge;
  const scope = globalThis as { osionosDesktop?: unknown };
  scope.osionosDesktop = { systemApps };
  try {
    const fake = programs({ available: false });
    await openSystemProgram(KATE, fake.bridge);
    await openSystemProgram(KATE, null);
    assert.deepEqual(launched, [KATE.id, KATE.id]);
    assert.deepEqual(fake.calls, [["available"]]);
    assert.equal(openTab(KATE.id), null);
  } finally {
    delete scope.osionosDesktop;
  }
});

test("a passing refusal (no X11 yet, no window manager measured) is asked again on the next click; a session reason is not", async () => {
  const launched: string[] = [];
  const scope = globalThis as { osionosDesktop?: unknown };
  scope.osionosDesktop = { systemApps: { launch: async (id: string) => { launched.push(id); return { ok: true }; } } };
  try {
    const flaky = programs({ answers: [{ available: false, reason: "x11_failed" }, { available: true }] });
    assert.deepEqual(await openSystemProgram(KATE, flaky.bridge, { os: "linux" }), { how: "window", reason: "x11_failed" });
    assert.deepEqual(await openSystemProgram(KATE, flaky.bridge, { os: "linux" }), { how: "tab" });
    assert.deepEqual(flaky.calls, [["available"], ["available"], ["open", programTabId(KATE.id), KATE.id]]);
    closeOpenTab(KATE.id);
    await tick();
    const thrown = programs();
    let throws = true;
    thrown.bridge.available = async () => { thrown.calls.push(["available"]); if (throws) { throws = false; throw new Error("ipc"); } return { available: true }; };
    assert.deepEqual(await openSystemProgram(KATE, thrown.bridge, { os: "linux" }), { how: "window", reason: "refused" });
    assert.deepEqual(await openSystemProgram(KATE, thrown.bridge, { os: "linux" }), { how: "tab" });
    closeOpenTab(KATE.id);
    await tick();
    const wayland = programs({ answers: [{ available: false, reason: "wayland" }, { available: true }] });
    await openSystemProgram(KATE, wayland.bridge, { os: "linux" });
    await openSystemProgram(KATE, wayland.bridge, { os: "linux" });
    assert.deepEqual(wayland.calls, [["available"]], "a session that can never hold a program is asked once per run");
    assert.equal(launched.length, 4);
  } finally {
    delete scope.osionosDesktop;
  }
});

test("a click on a tab whose program failed to open asks main again; one starting or held is only focused", async () => {
  const outcomes: ProgramOpening[] = [{ ok: false, reason: "launch_failed" }, { ok: true }];
  const fake = programs({ open: async () => outcomes.shift() ?? { ok: true } });
  await openSystemProgram(KATE, fake.bridge);
  assert.deepEqual(useProgramPhases.getState()[programTabId(KATE.id)], { phase: "failed", reason: "launch_failed" });
  await openSystemProgram(KATE, fake.bridge);
  assert.deepEqual(useProgramPhases.getState()[programTabId(KATE.id)], { phase: "held" });
  assert.equal(fake.calls.filter((call) => call[0] === "open").length, 2);
  const twice = [openSystemProgram(KATE, fake.bridge), openSystemProgram(KATE, fake.bridge)];
  await Promise.all(twice);
  assert.equal(fake.calls.filter((call) => call[0] === "open").length, 2, "a held program is focused, never started again");
  closeOpenTab(KATE.id);
  await tick();
});

test("the pane says it is starting, then why the program is not inside it; held has the slot without tabindex; hidden shows status above the slot", () => {
  const html = (phase: ProgramPhase | undefined) => renderToStaticMarkup(React.createElement(ProgramPaneView, { tab: programTab("program-a"), phase }));
  assert.match(html({ phase: "starting", since: Date.now() }), /role="status"[^>]*><p[^>]*>Starting Kate…/u);
  // Main waits up to 15 s for the window: the pane shows how long so far, never read out each second.
  assert.match(html({ phase: "starting", since: Date.now() - 7_000 }), /Starting Kate…<span aria-hidden="true"> 7 s<\/span>/u);
  assert.match(html({ phase: "failed", reason: "opened_outside" }), /Kate opened in its own window/u);
  assert.match(html({ phase: "failed", reason: "hold_failed" }), /Kate opened in its own window: ASAP could not hold it/u);
  // A tray-only program (KNotes) shows no window: never told it "opened in its own window".
  assert.match(html({ phase: "failed", reason: "no_new_window" }), /Kate started but showed no window\. It may be running in the system tray/u);
  assert.match(html({ phase: "failed", reason: "x11_failed: boom" }), /Kate could not open inside ASAP\./u, "an unknown reason is never shown raw");
  assert.match(html(undefined), /Kate is not running in this tab any more\./u);
  const heldHtml = html({ phase: "held" });
  assert.doesNotMatch(heldHtml, /tabindex/iu);
  assert.match(heldHtml, /role="region" aria-label="Program: Kate" data-native-view-slot="true"/u);
  const hiddenHtml = html({ phase: "hidden" });
  assert.match(hiddenHtml, /role="status"[^>]*>Kate is hidden: ASAP could not place it over this pane\./u);
  assert.match(hiddenHtml, /role="region" aria-label="Program: Kate" data-native-view-slot="true"/u);
  // MD11: a program that refused the pane's size was centred by main; the pane says why it is small.
  const fixedHtml = html({ phase: "held", fixedSize: true });
  assert.match(fixedHtml, /role="status"[^>]*>Kate keeps its own size, so it sits in the middle of this pane\./u);
  assert.match(fixedHtml, /role="region" aria-label="Program: Kate" data-native-view-slot="true"/u);
  assert.doesNotMatch(heldHtml, /keeps its own size/u);
});

test("main reporting hidden keeps the tab open and switches phase between hidden and held", async () => {
  const fake = programs();
  await openSystemProgram(KATE, fake.bridge);
  fake.state(programTabId(KATE.id), "hidden");
  assert.deepEqual(useProgramPhases.getState()[programTabId(KATE.id)], { phase: "hidden" });
  assert.ok(openTab(KATE.id));
  fake.state(programTabId(KATE.id), "held");
  assert.deepEqual(useProgramPhases.getState()[programTabId(KATE.id)], { phase: "held" });
  fake.state(programTabId(KATE.id), "held", { fixedSize: true });
  assert.deepEqual(useProgramPhases.getState()[programTabId(KATE.id)], { phase: "held", fixedSize: true });
  closeOpenTab(KATE.id);
  await tick();
});

test("a failed open keeps the tab and words the reason; a program that exits takes its tab", async () => {
  const outside = programs({ open: async () => ({ ok: false, reason: "opened_outside" }) });
  await openSystemProgram(KATE, outside.bridge);
  assert.deepEqual(useProgramPhases.getState()[programTabId(KATE.id)], { phase: "failed", reason: "opened_outside" });
  assert.ok(openTab(KATE.id));
  closeOpenTab(KATE.id);
  const fake = programs();
  await openSystemProgram(KATE, fake.bridge);
  fake.state(programTabId(KATE.id), "closed");
  assert.equal(openTab(KATE.id), null);
  await openSystemProgram(KATE, fake.bridge);
  fake.state(programTabId(KATE.id), "released");
  assert.equal(openTab(KATE.id), null, "a program main gave back to the desktop leaves no empty tab");
});

test("a tab closed while its program starts gets no phase when the answer comes", async () => {
  let answer: (value: ProgramOpening) => void = () => {};
  const fake = programs({ open: () => new Promise((resolve) => { answer = resolve; }) });
  const opening = openSystemProgram(KATE, fake.bridge);
  await tick();
  const starting = useProgramPhases.getState()[programTabId(KATE.id)];
  assert.equal(starting?.phase, "starting");
  assert.ok(starting?.phase === "starting" && Date.now() - starting.since < 5_000, "the tab notes when the program started");
  closeOpenTab(KATE.id);
  await tick();
  assert.deepEqual(fake.calls.at(-1), ["close", programTabId(KATE.id)], "main aborts the find");
  answer({ ok: false, reason: "closed" });
  await opening;
  assert.equal(useProgramPhases.getState()[programTabId(KATE.id)], undefined);
});

test("a restored layout never brings a program tab back, and a program tab is never an ActivePage", () => {
  const restored = pruneUnrestorableTabs(pane([programTab("program-a"), { ...programTab("tab-home"), kind: "home", pageId: "__home__" }]), "localhost");
  assert.deepEqual(collectPanes(restored)[0].tabs.map((t) => t.tabId), ["tab-home"]);
  assert.equal(collectPanes(restored)[0].activeTabId, "tab-home");
  assert.equal(tabToActivePage(programTab("program-a")), null);
});

test("removedTabIds names only the tabs of the kind asked that left", () => {
  const prev = pane([programTab("program-a"), programTab("program-b"), { ...programTab("tab-web"), kind: "browser" }]);
  const next = pane([programTab("program-b")]);
  assert.deepEqual(removedTabIds(prev, next, "program"), ["program-a"]);
  assert.deepEqual(removedTabIds(prev, next, "browser"), ["tab-web"]);
  assert.deepEqual(removedTabIds(prev, prev, "program"), []);
});
