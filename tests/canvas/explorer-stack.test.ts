// The Explorer's sections: the sash keeps both usable and leaves the body above it uncovered, and "Open in terminal" types one safe line.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import React from "react";
import { renderToString } from "react-dom/server";

import { FRAME_SECTION_MIN_PX, FRAME_TREE_SECTION_MIN_PX, SASH_CLASS, SECTION_HEADER_PX, STACK_CLASS, sectionStyle, shareWeight } from "../../src/features/ide/ui/ExplorerStack";
import { EXPLORER_TOOLBAR_HEIGHT_PX } from "../../src/features/ide/ui/ExplorerToolbar";
import { EXPLORER_ROW_HEIGHT_PX } from "../../src/features/ide/ui/WorkspaceExplorerRow";
import { WorkspaceExplorer } from "../../src/features/ide/ui/WorkspaceExplorer.tsx";
import type { WorkspaceFileOps } from "../../src/features/ide/model/workspaceFileOps.ts";
import { cdCommand } from "../../src/terminal-client/cdCommand";

test("a sash conserves the shared weight and never closes a section", () => {
  assert.deepEqual(shareWeight(1, 1, 0.5), [1.5, 0.5]);
  const [upper, lower] = shareWeight(1, 1, 5);
  assert.equal(upper + lower, 2);
  assert.ok(lower >= 0.1);
  assert.equal(shareWeight(1, 1, -5)[0], 0.1);
});

// A section's body can be a files frame, and a sash drawn over its editor would cover the text
// being edited; the sash may overlap the header below it, never the body above.
test("a sash reaches into the header below it and never over the section above", () => {
  const classes = SASH_CLASS.split(" ");
  assert.ok(!classes.some((c) => /^-(my|mt|inset-y|top)-/.test(c)), SASH_CLASS);
  assert.ok(classes.includes("h-2") && classes.includes("-mb-2"), SASH_CLASS);
});

// Under two rows a tree cannot take a drag past its edge: the browser's 20 px autoscroll bands
// cover it. A section at its minimum keeps its header, the tree's toolbar and four rows. A files
// frame draws no toolbar and no add-a-folder row: its folder section keeps its header and four rows,
// and the section wrapping the frame keeps exactly that, so it neither scrolls nor wastes 59 px.
const FOUR_ROWS = 4 * EXPLORER_ROW_HEIGHT_PX;
const BORDER = 1;
const FRAME_INSET = 2;

test("an open section at its minimum shows four rows of its tree", () => {
  const tree = sectionStyle({ collapsed: false, weight: 1 });
  assert.ok(Number(tree.minHeight) >= BORDER + SECTION_HEADER_PX + EXPLORER_TOOLBAR_HEIGHT_PX + FOUR_ROWS, JSON.stringify(tree));
  const frame = sectionStyle({ collapsed: false, weight: 1, minHeight: FRAME_SECTION_MIN_PX });
  const inner = sectionStyle({ collapsed: false, weight: 1, minHeight: FRAME_TREE_SECTION_MIN_PX });
  assert.equal(inner.minHeight, BORDER + SECTION_HEADER_PX + FOUR_ROWS);
  assert.equal(frame.minHeight, BORDER + SECTION_HEADER_PX + FRAME_INSET + FRAME_TREE_SECTION_MIN_PX);
  assert.equal(sectionStyle({ collapsed: false, weight: 3 }).flex, "3 1 0");
});

test("a folded section takes its header only and claims no minimum", () => {
  assert.deepEqual(sectionStyle({ collapsed: true, weight: 1 }), { flex: "0 0 auto" });
});

// Sections never shrink below their minimum; a window too short for all of them scrolls the stack.
test("the stack scrolls as a whole when its sections' minimums exceed it", () => {
  assert.ok(STACK_CLASS.split(" ").includes("overflow-y-auto"), STACK_CLASS);
});

test("a folder's name cannot escape the quoted cd", () => {
  assert.equal(cdCommand("/a/b c"), " cd '/a/b c'\n");
  assert.equal(cdCommand("/a'; rm -rf x #"), " cd '/a'\\''; rm -rf x #'\n");
  assert.equal(cdCommand("/a\nrm"), null);
  assert.equal(cdCommand("relative"), null);
});

test("a folder header's hidden actions take no room from its name, and stay reachable", () => {
  const src = readFileSync("src/features/ide/ui/ExplorerStack.tsx", "utf8");
  const actions = /className="(sr-only [^"]+)"/.exec(src)?.[1] ?? "";
  for (const reveal of ["group-hover/section:not-sr-only", "group-focus-within/section:not-sr-only", "[@media(hover:none)]:not-sr-only"]) assert.ok(actions.includes(reveal), `${reveal} in ${actions}`);
});

test("a files frame's tree leaves its actions to the folder header: no toolbar row", () => {
  const ops = { list: () => new Promise(() => undefined), canWatch: () => false } as unknown as WorkspaceFileOps;
  const html = (toolbar?: boolean) => renderToString(React.createElement(WorkspaceExplorer, { ops, onOpen: () => undefined, plainFiles: true, ...(toolbar === undefined ? {} : { toolbar }) }));
  assert.match(html(), /role="toolbar"/);
  assert.doesNotMatch(html(false), /role="toolbar"/);
  assert.doesNotMatch(readFileSync("src/editor-client/ExplorerView.tsx", "utf8"), /Add a folder/, "the header's Open folder is the one way in");
});
