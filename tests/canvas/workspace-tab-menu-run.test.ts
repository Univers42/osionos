// What a tab's right-click item does (ruling workbench WB3): the closes act on the pane's strip, the
// splits put the clicked tab beside itself, and a file item reaches the frame that holds the key as
// a message, since the app holds no path (F1).
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";

import { EDITOR_HOST, EDITOR_REVEAL, type AppToEditor } from "@/features/machines/model/editorFrameProtocol";
import { fileTabFrames, folderFrames } from "@/features/machines/model/frameMailboxes";
import { openMachineFile } from "@/features/machines/model/machineFileTab";
import { collectPanes } from "@/widgets/workspace-grid/model/layoutTree";
import { runTabMenuItem } from "@/widgets/workspace-grid/model/runTabMenu";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";

globalThis.requestAnimationFrame ??= (() => 0) as typeof requestAnimationFrame;

const panes = () => collectPanes(useWorkspaceLayout.getState().root);
const activePane = () => panes().find((pane) => pane.id === useWorkspaceLayout.getState().activePaneId)!;
const tabByTitle = (title: string) => activePane().tabs.find((tab) => tab.title === title)!;

test("Close Others keeps only the clicked tab", async () => {
  for (const name of ["a.c", "b.c", "c.c"]) openMachineFile(`${name}key0123456789012`, name);
  await runTabMenuItem("closeOthers", activePane().id, tabByTitle("b.c"));
  assert.deepEqual(activePane().tabs.map((tab) => tab.title), ["b.c"]);
});

test("Split Right puts the clicked tab in a new pane beside it", () => {
  openMachineFile("d.ckey0123456789012", "d.c");
  const before = panes().length;
  runTabMenuItem("splitRight", activePane().id, tabByTitle("b.c"));
  assert.equal(panes().length, before + 1);
  assert.equal(activePane().tabs.find((tab) => tab.tabId === activePane().activeTabId)?.title, "b.c");
});

test("Copy Path asks the file's own frame, by key, for main's host item", () => {
  const heard: AppToEditor[] = [];
  const stop = fileTabFrames.register("b.ckey0123456789012", (message) => heard.push(message));
  runTabMenuItem("copyPath", activePane().id, tabByTitle("b.c"));
  stop();
  assert.deepEqual(heard, [{ type: EDITOR_HOST, key: "b.ckey0123456789012", item: "copyPath" }]);
});

test("Reveal in Explorer View asks the frame of the file's machine section", () => {
  const machine = "0b1e4c2a-6f3d-4e8b-9a71-5c2d8e0f4b13";
  openMachineFile("remotekey0123456789", "r.c", machine);
  const heard: AppToEditor[] = [];
  const stop = folderFrames.register(machine, (message) => heard.push(message));
  runTabMenuItem("revealInExplorer", activePane().id, tabByTitle("r.c"));
  stop();
  assert.deepEqual(heard, [{ type: EDITOR_REVEAL, key: "remotekey0123456789" }]);
});
