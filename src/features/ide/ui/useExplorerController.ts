/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useExplorerController.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { MakePrivateOutcome } from "../../../editor-client/useMakePrivate";
import { PAGE_FILE_SUFFIX } from "../model/pageFileNames";
import React from "react";

import { flattenForRender, indexByRel } from "../model/explorerRows";
import { useExplorerTree } from "../model/useExplorerTree";
import type { WorkspaceFileOps } from "../model/workspaceFileOps";
import { parentOf } from "../model/workspacePath";
import type { ExplorerContextValue } from "./explorerContext";
import type { ExplorerRow, ExplorerRowKind } from "../model/explorerRows";
import { PATH_DRAGS, PLAIN_EXPLORER_HOST, type ExplorerHost } from "./explorerContext";
import { pendingStarter } from "./explorerPending";
import { useExplorerActions } from "./useExplorerActions";
import { useExplorerFocus } from "./useExplorerFocus";
import { useExplorerKeyDown } from "./useExplorerKeyDown";
import { useExplorerReveal } from "./useExplorerReveal";
import { useExplorerVirtualizer } from "./useExplorerVirtualizer";
import { dropForeign } from "./explorerForeignDrops";
import { acceptsDragOver, droppedRow } from "./WorkspaceExplorerRow";

/** Payload sent to the host widget when a row requests its page actions menu.
 *  The widget builds the PageContextMenu from this; the explorer stays generic. */
export type ExplorerMenuRequest = {
  /** Relative path of the row within the workspace tree. */
  rel: string;
  /** Row kind: "dir" | "page" | "code". */
  kind: ExplorerRowKind;
  /** Page ID if this row maps to a page entry (via pageIdOf); undefined otherwise. */
  pageId: string | undefined;
  /** Screen coordinates where the menu should anchor. */
  x: number;
  y: number;
  /** Starts the explorer's inline rename flow for this row. */
  rename(): void;
  /** Starts the explorer's delete confirm flow for this row. */
  remove(): void;
  /** Restores keyboard focus to the row after the menu closes. */
  restoreFocus(): void;
  /** Starts the inline create flow in the row's folder (the row itself when it is a folder). */
  create(kind: "file" | "dir"): void;
  /** Opens the row as a click would; a folder only toggles. */
  open(): void;
  /** Collapses every folder of this tree. */
  collapseAll(): void;
};

export type ExplorerControllerProps = {
  ops: WorkspaceFileOps;
  onOpen: (relPath: string, kind: "page" | "code") => void;
  pageIdOf?: (rel: string, kind: "dir" | "page" | "code") => string | undefined;
  onImportFolder?: () => void;
  onExportZip?: () => void;
  /** Optional callback fired when a row requests its context menu. When absent,
   *  openMenu in the context value is a no-op. */
  onRowMenu?: (request: ExplorerMenuRequest) => void;
  /** Folders open (and listed) from the first paint. Keep the array identity stable. */
  defaultExpanded?: readonly string[];
  /** One muted line shown in an expanded, empty folder, by folder path. Keep stable too. */
  emptyHints?: Readonly<Record<string, string>>;
  /** The app's stores, when the tree runs in the app. */
  host?: ExplorerHost;
  /** A folder on a computer: `.omd` is an ordinary file, and there are no pages. */
  plainFiles?: boolean;
  /** False: the tree stays in its parent's flow and scrolls with it (the sidebar). */
  ownScroll?: boolean;
  /** False: the host confirms a delete itself (main's box on the desktop), so the tree sends it at once. */
  confirmsDelete?: boolean;
  /** Why rename and delete wait (ruling LF60), or null when they may be sent. F2, Delete and the
   *  menu tell it instead of starting; create is never held. */
  writesHeld?: string | null;
  /** Fired when the empty area or the folder header asks for its menu; absent, they have none. */
  onAreaMenu?: (request: ExplorerMenuRequest) => void;
  /** ⌫ deletes like Delete (the desktop). */
  backspaceDeletes?: boolean;
  /** Offered on a `PermissionDenied:shared-path` refusal for a machine folder (MC15-MC23). */
  makePrivate?: (rel: string) => Promise<MakePrivateOutcome>;
};

/** Wires tree state, focus, mutations and keys into the context value the rows
 *  read plus the root-level handlers. No JSX: WorkspaceExplorer only lays out. */
export function useExplorerController(props: ExplorerControllerProps) {
  const { ops, onOpen, pageIdOf, onRowMenu, onAreaMenu, defaultExpanded, emptyHints, host = PLAIN_EXPLORER_HOST, plainFiles = false, ownScroll = true, confirmsDelete = true } = props;
  const tree = useExplorerTree(ops, defaultExpanded, plainFiles);
  const actions = useExplorerActions({ ops, tree, onOpen, plainFiles, makePrivate: props.makePrivate });
  const { pending } = actions;
  // Rename and delete (key or menu) start through this setter, so a host that confirms deletes itself gets them at once.
  const setPending = pendingStarter({ confirmsDelete, held: props.writesHeld }, actions);
  const drags = host.drags ?? PATH_DRAGS;
  const creating = pending?.type === "create" ? pending : null;
  const rows = React.useMemo(() => flattenForRender(tree.dirs, tree.expanded, creating, emptyHints), [tree.dirs, tree.expanded, creating, emptyHints]);
  const visible = React.useMemo(() => rows.flatMap((row) => (row.type === "item" ? [row.item] : [])), [rows]);
  const rowIndex = React.useMemo(() => indexByRel(rows), [rows]);
  const { rootRef, tabbableRel, focusRow } = useExplorerFocus(rowIndex, visible[0]?.rel ?? "");
  const reveal = useExplorerReveal(tree.setOpen, rowIndex, focusRow);
  const { scrollRef, virtualizer } = useExplorerVirtualizer(rows, rowIndex.get(tabbableRel) ?? -1, ownScroll);

  const activate: ExplorerContextValue["activate"] = (rel, row) => {
    focusRow(rel);
    if (row.kind !== "dir") return onOpen(rel, row.kind);
    tree.setOpen(rel, !tree.expanded.has(rel));
    if (row.pageFile) onOpen(`${rel}${PAGE_FILE_SUFFIX}`, "page");
  };
  const cancelEdit = (): void => { actions.setPending(null); focusRow(tabbableRel); };
  const startNew = (kind: "file" | "dir") => (): void => {
    const current = visible.find((item) => item.rel === tabbableRel);
    actions.startCreate(current ? (current.row.kind === "dir" ? current.rel : current.parentRel) : "", kind);
  };

  // A closed menu returns keyboard focus to its row unless the chosen action
  // started an inline flow (rename/delete) that owns focus until its own
  // cancel/submit. Those actions bump the token so the armed restore is dropped;
  // otherwise focusRow would blur the just-mounted input and commit the edit.
  const restoreToken = React.useRef(0);
  const startFlow = (next: { type: "rename" | "delete"; rel: string }): void => {
    // A delete the host confirms has no inline flow, and a held one starts nothing, so the menu
    // still hands focus back to the row.
    if (setPending(next) && (next.type === "rename" || confirmsDelete)) restoreToken.current++;
  };
  const startCreateFrom = (dir: string) => (kind: "file" | "dir"): void => {
    restoreToken.current++;
    actions.startCreate(dir, kind);
  };

  const menuRequest = (rel: string, kind: ExplorerRowKind, at: { x: number; y: number }, refocus: () => void): ExplorerMenuRequest => ({
    rel,
    kind,
    pageId: pageIdOf?.(rel, kind),
    x: at.x,
    y: at.y,
    rename: () => startFlow({ type: "rename", rel }),
    remove: () => startFlow({ type: "delete", rel }),
    create: startCreateFrom(kind === "dir" ? rel : parentOf(rel)),
    open: () => { if (kind !== "dir") onOpen(rel, kind); },
    collapseAll: tree.collapseAll,
    restoreFocus: () => {
      const token = ++restoreToken.current;
      // Deferred one microtask: PageContextMenu runs onClose before action.run,
      // so a rename/remove fired right after can still cancel this restore.
      queueMicrotask(() => {
        if (restoreToken.current === token) refocus();
      });
    },
  });
  const openMenu = (rel: string, row: ExplorerRow, at: { x: number; y: number }): void => {
    onRowMenu?.(menuRequest(rel, row.kind, at, () => focusRow(rel)));
  };
  /** The empty area's and the folder header's menu: create at the top. Focus goes back to
   *  `returnTo` (the header's button) or else to the tree's tabbable row. */
  const openAreaMenu = (at: { x: number; y: number }, returnTo?: HTMLElement | null): void => {
    onAreaMenu?.(menuRequest("", "dir", at, () => (returnTo ? returnTo.focus() : focusRow(tabbableRel))));
  };

  const value: ExplorerContextValue = {
    dirs: tree.dirs,
    expanded: tree.expanded,
    tabbableRel,
    pageIdOf,
    pending,
    focusRow,
    activate,
    cancelEdit,
    submitCreate: actions.submitCreate,
    submitRename: actions.submitRename,
    moveTo: actions.moveTo,
    retry: (dir) => void tree.load(dir),
    openMenu,
    host,
  };
  const onKeyDown = useExplorerKeyDown({
    visible,
    tabbableRel,
    expanded: tree.expanded,
    setOpen: tree.setOpen,
    focusRow,
    activate,
    setPending,
    rootRef,
    openMenu,
    backspaceDeletes: props.backspaceDeletes,
  });
  const onRootDragOver = (event: React.DragEvent): void => {
    acceptsDragOver(drags, event);
  };
  const onRootDrop = (event: React.DragEvent): void => {
    const from = droppedRow(drags, event.dataTransfer, event.nativeEvent.isTrusted);
    if (!from) {
      if (dropForeign(drags, event, "")) event.preventDefault();
      return;
    }
    event.preventDefault();
    if (parentOf(from) !== "") actions.moveTo(from, "");
  };

  return { tree, actions, value, rootRef, onKeyDown, onRootDragOver, onRootDrop, cancelEdit, newIn: startNew, openAreaMenu, reveal, rows, scrollRef, virtualizer };
}
