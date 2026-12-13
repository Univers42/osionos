// A file from this computer opens as a tab in the body (ruling 2026-12-13 disk file tabs, LF30): one
// tab per opaque key, so a second click focuses the tab already there, and the pane frames exactly
// the files page with no query, hearing its file only after the page said it listens.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { DESKTOP_FILES_PAGE } from "@/features/machines/model/desktopFilesFrame";
import { markMachineFile, openMachineFile } from "@/features/machines/model/machineFileTab";
import { DesktopFileTab } from "@/features/machines/ui/DesktopFileTab";
import { collectPanes } from "@/widgets/workspace-grid/model/layoutTree";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";

const KEY = "abcdefghij0123456789";
const fileTabs = () => collectPanes(useWorkspaceLayout.getState().root).flatMap((pane) => pane.tabs).filter((tab) => tab.kind === "machine-file");

test("a file opened twice keeps one tab, and the second open focuses it", () => {
  openMachineFile(KEY, "notes.omd");
  openMachineFile("zyxwvutsrq9876543210", "main.c");
  openMachineFile(KEY, "notes.omd");
  const tabs = fileTabs();
  assert.deepEqual(tabs.map((tab) => tab.title), ["notes.omd", "main.c"]);
  const state = useWorkspaceLayout.getState();
  const active = collectPanes(state.root).find((pane) => pane.id === state.activePaneId);
  assert.equal(active?.activeTabId, tabs[0].tabId);
});

test("the tab's title follows the page's unsaved mark and stays a base name", () => {
  markMachineFile(KEY, "notes.omd", true);
  assert.equal(fileTabs()[0].title, "● notes.omd");
  markMachineFile(KEY, "notes.omd", false);
  assert.equal(fileTabs()[0].title, "notes.omd");
});

test("the pane frames exactly the files page, with no query and no key in its markup", () => {
  const html = renderToStaticMarkup(React.createElement(DesktopFileTab, { fileKey: KEY }));
  assert.match(html, new RegExp(`<iframe[^>]* src="${DESKTOP_FILES_PAGE}"`));
  assert.equal(html.includes(KEY), false);
  assert.equal(html.includes("?"), false);
});
