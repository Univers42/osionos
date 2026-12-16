// A file from this computer opens as a tab in the body (ruling 2026-12-13 disk file tabs, LF30): one
// tab per opaque key, so a second click focuses the tab already there, and the pane frames exactly
// the files page with no query, hearing its file only after the page said it listens.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { DESKTOP_FILES_PAGE } from "@/features/machines/model/desktopFilesFrame";
import { askOpenFocus, fileFrameTitle, handFocusTo, markMachineFile, openMachineFile, openMachineFileToSide, takeOpenFocus, useOpenFocusAsk } from "@/features/machines/model/machineFileTab";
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

test("this computer's pane frames exactly the files page, with no query and no key in its markup", () => {
  const html = renderToStaticMarkup(React.createElement(DesktopFileTab, { fileKey: KEY }));
  assert.match(html, new RegExp(`<iframe[^>]* src="${DESKTOP_FILES_PAGE}"`));
  assert.equal(html.includes(KEY), false);
  assert.equal(html.includes("?"), false);
});

// MW71: main answers NotFound when a frame names a root outside its scope, so a machine's file is
// framed in that machine's scope, the same page its folder section frames.
test("a machine file's pane frames the files page in that machine's scope, still with no key", () => {
  const machine = "0b1e4c2a-6f3d-4e8b-9a71-5c2d8e0f4b13";
  const html = renderToStaticMarkup(React.createElement(DesktopFileTab, { fileKey: KEY, machine }));
  assert.match(html, new RegExp(`<iframe[^>]* src="${DESKTOP_FILES_PAGE.replace(/[.?]/g, "\\$&")}\\?machine=${machine}"`));
  assert.equal(html.includes(KEY), false);
});

test("F15: a file tab names the machine its file is on, and this computer's keeps its title", () => {
  const machine = "0b1e4c2a-6f3d-4e8b-9a71-5c2d8e0f4b13";
  const listed = [{ id: machine, label: "build box" }];
  assert.equal(fileFrameTitle(undefined, listed), "File on this computer");
  assert.equal(fileFrameTitle(machine, listed), "File on build box");
  assert.equal(fileFrameTitle(machine, []), "File on another computer");
});

test("a file opened from a machine's section remembers the machine on its tab", () => {
  const machine = "0b1e4c2a-6f3d-4e8b-9a71-5c2d8e0f4b13";
  openMachineFile("machinefile0123456789", "remote.c", machine);
  openMachineFile("localfile00123456789", "local.c");
  const byTitle = Object.fromEntries(fileTabs().map((tab) => [tab.title, tab]));
  assert.equal(byTitle["remote.c"].machine, machine);
  assert.equal("machine" in byTitle["local.c"], false);
});

test("Open to the Side puts the file in a new pane to the right and leaves the current pane as it was", () => {
  openMachineFile(KEY, "notes.omd");
  const before = useWorkspaceLayout.getState();
  const from = collectPanes(before.root).find((pane) => pane.id === before.activePaneId);
  openMachineFileToSide("sidefile000123456789", "side.c");
  const after = useWorkspaceLayout.getState();
  const panes = collectPanes(after.root);
  const side = panes.find((pane) => pane.id === after.activePaneId);
  assert.notEqual(side?.id, from?.id);
  assert.deepEqual(side?.tabs.map((tab) => [tab.title, tab.fileKey]), [["side.c", "sidefile000123456789"]]);
  assert.deepEqual(panes.find((pane) => pane.id === from?.id)?.tabs, from?.tabs);
  assert.equal(panes.findIndex((pane) => pane.id === side?.id), panes.findIndex((pane) => pane.id === from?.id) + 1);
  assert.equal(after.root.type === "split" && after.root.direction, "row");
});

// Monaco's Paste and Copy read and write the clipboard through the async Clipboard API, which a
// frame gets only when its parent grants it (the audit's "blocked because of a permissions policy").
test("a file pane grants its frame the clipboard, read and write, and nothing else", () => {
  const html = renderToStaticMarkup(React.createElement(DesktopFileTab, { fileKey: KEY }));
  assert.match(html, /<iframe[^>]* allow="clipboard-read; clipboard-write"/);
});

// asap #292 (ADR 0118 C4): a file a person opens takes the focus once its pane is up, unless it moved.
test("an open asks for the focus once, and only where the open left it", () => {
  const tree = {} as Element;
  const elsewhere = {} as Element;
  askOpenFocus(KEY, tree);
  const ask = useOpenFocusAsk.getState().ask;
  assert.equal(ask?.key, KEY);
  assert.equal(takeOpenFocus(ask!, tree), true);
  assert.equal(takeOpenFocus(ask!, tree), false);
  askOpenFocus(KEY, tree);
  assert.equal(takeOpenFocus(useOpenFocusAsk.getState().ask!, elsewhere), false);
  assert.equal(useOpenFocusAsk.getState().ask, null);
});

test("opening, and opening to the side, both ask for the focus", () => {
  openMachineFile(KEY, "notes.omd");
  assert.equal(useOpenFocusAsk.getState().ask?.key, KEY);
  openMachineFileToSide("zyxwvutsrq9876543210", "main.c");
  assert.equal(useOpenFocusAsk.getState().ask?.key, "zyxwvutsrq9876543210");
  useOpenFocusAsk.setState({ ask: null });
});

// A press in the tree's frame leaves the page naming the pane it last focused (measured 2026-12-16).
test("handing the focus to a pane the page still names lets go of it first", () => {
  const calls: string[] = [];
  const frame = {
    tagName: "IFRAME",
    focus: () => { calls.push("focus"); },
    blur: () => { calls.push("blur"); },
    dispatchEvent: () => { calls.push("returned"); return true; },
  } as unknown as HTMLIFrameElement;
  handFocusTo(frame, frame);
  assert.deepEqual(calls, ["blur", "focus", "returned"]);
  calls.length = 0;
  handFocusTo(frame, null);
  assert.deepEqual(calls, ["focus", "returned"]);
});
