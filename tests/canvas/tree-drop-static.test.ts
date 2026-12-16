/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   tree-drop-static.test.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getEventListeners } from "node:events";
import { runInNewContext } from "node:vm";
import { watchTreeDragExit } from "../../src/features/machines/model/useDesktopFilesFrame.ts";

const source = (path: string) => readFileSync("src/" + path, "utf8");

test("the files-origin overlay only relays trusted positions", () => {
  const script = source("editor-client/public/drop.js");
  assert.doesNotMatch(script, /getData|fetch|frames|\.files/);
  assert.match(script, /!event\.isTrusted/);
  assert.match(script, /"app:\/\/osionos"/);
  const html = source("editor-client/public/drop.html");
  assert.match(html, /<script defer src="drop\.js"><\/script>/);
  assert.equal(html.match(/<script/g)?.length, 1);
  assert.match(html, /<body><\/body>/);
});

test("native row drag stays trusted and no document replays events", () => {
  const row = source("features/ide/ui/WorkspaceExplorerRow.tsx");
  assert.match(row, /^    draggable: !renaming,$/m);
  assert.match(row, /event\.nativeEvent\.isTrusted && rel !== dropDir/);
  for (const path of [
    "editor-client/ExplorerView.tsx", "editor-client/main.tsx", "editor-client/dropContent.ts", "editor-client/public/drop.js",
    "features/ide/ui/WorkspaceExplorerRow.tsx", "features/ide/ui/explorerContext.ts", "features/block-editor/ui/BlockEditorSurface.tsx",
    "features/machines/model/useDesktopFilesFrame.ts", "features/machines/model/treeDrop.ts", "features/machines/model/editorFrameProtocol.ts",
    "features/machines/ui/DesktopFoldersSection.tsx", "widgets/workspace-grid/ui/PaneView.tsx",
  ]) assert.doesNotMatch(source(path), /dispatch\s*Event|new\s+DragEvent/, path);
});

test("only trusted native workspace drops report a position, without reading the payload", () => {
  const handlers = new Map<string, (event: object) => void>();
  const posts: unknown[] = [];
  runInNewContext(source("editor-client/public/drop.js"), {
    addEventListener: (name: string, handler: (event: object) => void) => handlers.set(name, handler),
    parent: { postMessage: (data: unknown, origin: string) => posts.push({ data, origin }) },
  });
  const drop = handlers.get("drop");
  assert.ok(drop);
  const event = { isTrusted: true, clientX: 1.7, clientY: 3, preventDefault() {},
    dataTransfer: { types: ["application/x-osio-workspace-path"], dropEffect: "none", effectAllowed: "move" } };
  drop({ ...event, isTrusted: false });
  drop({ ...event, dataTransfer: { types: ["text/plain"] } });
  assert.equal(posts.length, 0);
  drop(event);
  assert.equal(event.dataTransfer.dropEffect, "move");
  // The answer has to be one of the source's allowed effects, or the browser delivers no drop.
  for (const [effectAllowed, answer] of [["copyMove", "move"], ["all", "move"], ["copy", "copy"], ["copyLink", "copy"], ["link", "link"]]) {
    const other = { ...event, dataTransfer: { ...event.dataTransfer, effectAllowed } };
    drop(other);
    assert.equal(other.dataTransfer.dropEffect, answer, effectAllowed);
  }
  posts.length = 1;
  assert.deepEqual(JSON.parse(JSON.stringify(posts)), [
    { data: { type: "osionos-editor/drag-drop", x: 2, y: 3 }, origin: "app://osionos" },
  ]);
});

test("a pointer event in the drop frame is reported once, and again only after a drag enters or a second passes", () => {
  const handlers = new Map<string, (event: object) => void>();
  const posts: unknown[] = [];
  runInNewContext(source("editor-client/public/drop.js"), {
    addEventListener: (name: string, handler: (event: object) => void, options?: { passive?: boolean }) => {
      if (name.startsWith("pointer")) assert.equal(options?.passive, true, name);
      handlers.set(name, handler);
    },
    parent: { postMessage: (data: unknown, origin: string) => posts.push({ data, origin }) },
  });
  const said = () => JSON.parse(JSON.stringify(posts));
  const stray = { data: { type: "osionos-editor/drag-stray" }, origin: "app://osionos" };
  handlers.get("pointermove")?.({ isTrusted: false, timeStamp: 10 });
  assert.deepEqual(said(), []);
  // macOS scrolls while a drag is held: a wheel event reaches the frame mid-drag there (measured,
  // 20 of 20 paced drops cancelled on the Mac), so a wheel proves nothing and has no listener.
  assert.equal(handlers.has("wheel"), false);
  for (const name of ["pointermove", "pointerdown"]) handlers.get(name)?.({ isTrusted: true, timeStamp: 20 });
  assert.deepEqual(said(), [stray]);
  handlers.get("pointerdown")?.({ isTrusted: true, timeStamp: 1021 });
  assert.deepEqual(said(), [stray, stray]);
  handlers.get("dragenter")?.({ isTrusted: true, preventDefault() {},
    dataTransfer: { types: ["application/x-osio-workspace-path"], effectAllowed: "move" } });
  handlers.get("pointermove")?.({ isTrusted: true, timeStamp: 1030 });
  assert.deepEqual(said(), [stray, stray, stray]);
});

test("blur, page hide, visibility changes and Escape each deactivate and remove listeners", () => {
  const host = new EventTarget();
  const page = new EventTarget();
  for (const name of ["blur", "pagehide", "visibilitychange", "keydown"]) {
    const target = name === "visibilitychange" ? page : host;
    const exits = watchTreeDragExit(host, page, () => exits.abort());
    const [exit] = getEventListeners(target, name);
    if (name === "keydown") exit({ key: "Enter" });
    assert.equal(exits.signal.aborted, false);
    exit({ key: "Escape" });
    assert.ok(exits.signal.aborted);
    assert.equal(getEventListeners(target, name).length, 0);
  }
});
