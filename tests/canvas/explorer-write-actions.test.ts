/* ************************************************************************** */
/*  explorer-write-actions.test.ts — a machine's folders are read-only, so    */
/*  its tree offers no write action; one decision says so, and this           */
/*  computer's folders keep every action they had.                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToString } from "react-dom/server";

import { offersWrites } from "../../src/editor-client/desktopSession.ts";
import { PATH_DRAGS, readOnlyDrags } from "../../src/features/ide/ui/explorerContext.ts";
import { WorkspaceExplorer } from "../../src/features/ide/ui/WorkspaceExplorer.tsx";
import type { WorkspaceFileOps } from "../../src/features/ide/model/workspaceFileOps.ts";

test("only a machine's folders are offered no write action", () => {
  // This computer's files edition serves a folder read-only until its owner allows edits in main's own box,
  // so its tree still offers writes and main asks (askingToEdit).
  assert.equal(offersWrites({ desktop: true }), true, "local read-only root");
  assert.equal(offersWrites({}), true, "local editable root");
  assert.equal(offersWrites({ desktop: true, machine: "0f8e2a4c-1b3d-4e5f-8a9b-0c1d2e3f4a5b" }), false, "machine root");
});

test("a read-only tree still lets a row be dragged to a pane but takes no drop", () => {
  const drags = readOnlyDrags(PATH_DRAGS);
  assert.equal(drags.start("a/b.ts", true), "a/b.ts");
  assert.equal(drags.namesPage, PATH_DRAGS.namesPage);
  assert.equal(drags.accepts(), false);
  assert.equal(drags.claim("a/b.ts"), null);
});

const never = (): Promise<never> => new Promise(() => undefined);
const OPS = { list: never, readFile: never, writeFile: never, createFile: never, createDir: never, rename: never, move: never, remove: never, canWatch: () => false, watch: never } as unknown as WorkspaceFileOps;

const toolbarOf = (readOnly: boolean | undefined): string[] => {
  const html = renderToString(React.createElement(WorkspaceExplorer, { ops: OPS, onOpen: () => undefined, plainFiles: true, readOnly }));
  return [...html.matchAll(/aria-label="([^"]+)"/g)].map((match) => match[1]);
};

test("a read-only tree's toolbar keeps collapse and refresh, and nothing that writes", () => {
  const labels = toolbarOf(true);
  assert.ok(labels.includes("Collapse all") && labels.includes("Refresh"), labels.join(", "));
  assert.ok(!labels.includes("New file") && !labels.includes("New folder"), labels.join(", "));
});

test("an editable tree's toolbar is unchanged", () => {
  for (const readOnly of [undefined, false]) {
    const labels = toolbarOf(readOnly);
    for (const name of ["New file", "New folder", "Collapse all", "Refresh"]) assert.ok(labels.includes(name), `${name} in ${labels.join(", ")}`);
  }
});
