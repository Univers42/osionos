// A close never drops unsaved edits without asking (WB3 data-loss rule): the tab's ×, its menu
// closes, File › Close tab and the pane's close all ask once, naming the unsaved files, and keep
// every tab when the answer is no or no box is there to ask.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import "./support/memory-local-storage.ts";

import { setActionGuardHandlers, type ConfirmRequest } from "@/features/app-actions/model/runAppAction";
import { markMachineFile, openMachineFile } from "@/features/machines/model/machineFileTab";
import { closeActivePane, closeActiveTab } from "@/widgets/top-bar/model/menus/menuActions";
import { collectPanes } from "@/widgets/workspace-grid/model/layoutTree";
import { closeTabsAsking } from "@/widgets/workspace-grid/model/closeTabsAsking";
import { runTabMenuItem } from "@/widgets/workspace-grid/model/runTabMenu";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";

globalThis.requestAnimationFrame ??= (() => 0) as typeof requestAnimationFrame;

const panes = () => collectPanes(useWorkspaceLayout.getState().root);
const activePane = () => panes().find((pane) => pane.id === useWorkspaceLayout.getState().activePaneId)!;
const titles = () => activePane().tabs.map((tab) => tab.title);
const tabByName = (name: string) => activePane().tabs.find((tab) => tab.title?.endsWith(name))!;
const keyOf = (name: string) => `${name}key0123456789012`;

let asked: ConfirmRequest[] = [];
function answer(value: boolean): void {
  asked = [];
  const confirm = (req: ConfirmRequest) => { asked.push(req); return Promise.resolve(value); };
  setActionGuardHandlers({ confirm, typedConfirm: () => Promise.resolve(false) });
}

beforeEach(() => {
  useWorkspaceLayout.getState().reset();
  for (const name of ["a.c", "b.c", "c.c"]) openMachineFile(keyOf(name), name);
  markMachineFile(keyOf("a.c"), "a.c", true);
  markMachineFile(keyOf("c.c"), "c.c", true);
});

test("Close All asks once, naming only the unsaved files, and No keeps every tab", async () => {
  answer(false);
  await runTabMenuItem("closeAll", activePane().id, tabByName("b.c"));
  assert.equal(asked.length, 1);
  assert.match(asked[0].message, /a\.c/);
  assert.match(asked[0].message, /c\.c/);
  assert.doesNotMatch(asked[0].message, /b\.c|●/);
  assert.deepEqual(titles().filter((title) => title !== "Home"), ["● a.c", "b.c", "● c.c"]);
});

test("Close All closes everything once the owner chooses to lose the changes", async () => {
  answer(true);
  await runTabMenuItem("closeAll", activePane().id, tabByName("b.c"));
  assert.equal(asked.length, 1);
  assert.equal(titles().some((title) => title?.endsWith(".c")), false);
});

test("Close Others asks only about the unsaved tabs it would close", async () => {
  answer(false);
  await runTabMenuItem("closeOthers", activePane().id, tabByName("a.c"));
  assert.equal(asked.length, 1);
  assert.match(asked[0].message, /c\.c/);
  assert.doesNotMatch(asked[0].message, /a\.c/);
});

test("the single close asks for an unsaved tab and closes a saved one without a box", async () => {
  answer(false);
  await closeTabsAsking(activePane().id, [tabByName("a.c").tabId]);
  await closeTabsAsking(activePane().id, [tabByName("b.c").tabId]);
  assert.equal(asked.length, 1);
  assert.deepEqual(titles().filter((title) => title !== "Home"), ["● a.c", "● c.c"]);
});

test("with no box mounted an unsaved tab stays open", async () => {
  setActionGuardHandlers(null);
  await runTabMenuItem("close", activePane().id, tabByName("c.c"));
  assert.ok(titles().includes("● c.c"));
});

test("File › Close tab and Close pane ask before an unsaved tab goes", async () => {
  answer(false);
  useWorkspaceLayout.getState().setActiveTab(activePane().id, tabByName("a.c").tabId);
  await closeActiveTab();
  useWorkspaceLayout.getState().splitActivePane(activePane().id, "row");
  const before = panes().length;
  useWorkspaceLayout.getState().setActivePane(panes()[0].id);
  await closeActivePane();
  assert.equal(asked.length, 2);
  assert.equal(panes().length, before);
  assert.ok(titles().includes("● a.c"));
});
