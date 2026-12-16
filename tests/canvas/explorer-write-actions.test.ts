/* ************************************************************************** */
/*  explorer-write-actions.test.ts — a machine's folders take writes once     */
/*  its owner allows edits (writes contract), so no session hides the tree's  */
/*  write actions: main answers ReadOnly and the frame asks.                  */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToString } from "react-dom/server";

import * as desktopSession from "../../src/editor-client/desktopSession.ts";
import * as explorerContext from "../../src/features/ide/ui/explorerContext.ts";
import { WorkspaceExplorer } from "../../src/features/ide/ui/WorkspaceExplorer.tsx";
import type { WorkspaceFileOps } from "../../src/features/ide/model/workspaceFileOps.ts";

test("no session decides in the frame that a folder takes no write", () => {
  assert.equal("offersWrites" in desktopSession, false);
  assert.equal("readOnlyDrags" in explorerContext, false, "a machine's tree takes a drop like this computer's");
});

const never = (): Promise<never> => new Promise(() => undefined);
const OPS = { list: never, readFile: never, writeFile: never, createFile: never, createDir: never, rename: never, move: never, remove: never, canWatch: () => false, watch: never } as unknown as WorkspaceFileOps;

const toolbarOf = (props: { confirmsDelete?: boolean }): string[] => {
  const html = renderToString(React.createElement(WorkspaceExplorer, { ops: OPS, onOpen: () => undefined, plainFiles: true, ...props }));
  return [...html.matchAll(/aria-label="([^"]+)"/g)].map((match) => match[1]);
};

test("every tree's toolbar offers New file, New folder, Collapse all and Refresh", () => {
  for (const props of [{}, { confirmsDelete: false }]) {
    const labels = toolbarOf(props);
    for (const name of ["New file", "New folder", "Collapse all", "Refresh"]) assert.ok(labels.includes(name), `${name} in ${labels.join(", ")}`);
  }
});

test("a tree with an area menu keeps an empty strip below its rows, so a right-click always finds blank space", () => {
  const html = (onAreaMenu?: () => void) => renderToString(React.createElement(WorkspaceExplorer, { ops: OPS, onOpen: () => undefined, plainFiles: true, ...(onAreaMenu ? { onAreaMenu } : {}) }));
  assert.match(html(() => undefined), /data-explorer-area-strip/);
  assert.doesNotMatch(html(), /data-explorer-area-strip/);
});
