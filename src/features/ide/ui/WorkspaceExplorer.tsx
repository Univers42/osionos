/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   WorkspaceExplorer.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";

import { useExplorerController, type ExplorerControllerProps } from "./useExplorerController";
import { baseName } from "../model/workspacePath";
import { ExplorerProvider, WORKSPACE_EXPLORER_COPY, type ExplorerCopy } from "./explorerContext";
import { ExplorerDeleteConfirm, ExplorerEmpty, ExplorerError, ExplorerLoading, ExplorerNotice } from "./ExplorerStates";
import { ExplorerToolbar } from "./ExplorerToolbar";
import { ExplorerVirtualList } from "./ExplorerVirtualList";

/** Lets the folder header, which sits outside the tree, open the tree's empty-area menu. */
export type ExplorerAreaHandle = {
  openAreaMenu(at: { x: number; y: number }, returnTo?: HTMLElement | null): void;
  /** Opens the folders above `rel` and focuses its row. */
  reveal(rel: string): void;
  /** The toolbar's actions, for a header that carries them in place of the toolbar row. */
  newFile(): void;
  newFolder(): void;
  refresh(): void;
  collapseAll(): void;
};

/** `toolbar={false}`: the caller's header carries the actions through `handle`, so no second row. */
export type WorkspaceExplorerProps = ExplorerControllerProps & { copy?: ExplorerCopy; handle?: React.Ref<ExplorerAreaHandle>; toolbar?: boolean };

/** The one workspace tree: lazy, keyboard-navigable (WAI-ARIA tree), reads and
 *  writes only through `ops`. `onOpen` gets a path: the caller maps it to a page
 *  or editor. */
export const WorkspaceExplorer: React.FC<WorkspaceExplorerProps> = ({ copy = WORKSPACE_EXPLORER_COPY, handle, toolbar = true, ...props }) => {
  const { tree, actions, value, rootRef, onKeyDown, onRootDragOver, onRootDrop, cancelEdit, newIn, openAreaMenu, reveal, rows, scrollRef, virtualizer } = useExplorerController(props);
  React.useImperativeHandle(handle, () => ({
    openAreaMenu, reveal, newFile: newIn("file"), newFolder: newIn("dir"), refresh: () => void tree.refresh(), collapseAll: tree.collapseAll,
  }));
  // A row's own menu stops here first; an input keeps the native menu for its text.
  const onAreaContextMenu = (event: React.MouseEvent): void => {
    if (event.target instanceof HTMLInputElement) return;
    event.preventDefault();
    openAreaMenu({ x: event.clientX, y: event.clientY });
  };
  const root = tree.dirs[""];
  const { pending } = actions;
  const isEmpty = root?.status === "ready" && root.rows.length === 0 && pending?.type !== "create";
  const deleting = pending?.type === "delete" ? pending.rel : null;

  return (
    <ExplorerProvider value={value}>
      <div
        ref={rootRef}
        onKeyDown={onKeyDown}
        onDragOver={onRootDragOver}
        onDrop={onRootDrop}
        // Only the page-flow tree (ownScroll false) claims 8rem: a tree with its own scroller fits the
        // section it is given, or a stacked section at its minimum cuts the tree's bottom rows off.
        className={props.ownScroll === false ? "flex min-h-32 flex-1 flex-col" : "flex min-h-0 flex-1 flex-col"}
      >
        {toolbar && <ExplorerToolbar
          label={copy.toolbar}
          onNewFile={newIn("file")}
          onNewFolder={newIn("dir")}
          onRefresh={() => void tree.refresh()}
          onCollapseAll={tree.collapseAll}
          onImportFolder={props.onImportFolder}
          onExportZip={props.onExportZip}
        />}
        {actions.notice && (
          <ExplorerNotice
            message={actions.notice}
            onDismiss={actions.dismissNotice}
            action={actions.onMakePrivate ? { label: "Make private…", onClick: actions.onMakePrivate } : undefined}
          />
        )}
        {tree.watchNotice && <ExplorerNotice message={tree.watchNotice} />}
        <div ref={scrollRef} data-workspace-explorer-scroll onContextMenu={props.onAreaMenu ? onAreaContextMenu : undefined} className={props.ownScroll === false ? "flex-none overflow-visible" : "min-h-0 flex-1 overflow-auto"}>
          {(!root || root.status === "loading") && <ExplorerLoading text={copy.loading} />}
          {root?.status === "error" && <ExplorerError title={copy.errorTitle} message={root.message} onRetry={() => void tree.load("")} />}
          {isEmpty && <ExplorerEmpty title={copy.emptyTitle} onNewFile={newIn("file")} onNewFolder={newIn("dir")} />}
          {root?.status === "ready" && !isEmpty && <ExplorerVirtualList rows={rows} virtualizer={virtualizer} />}
          {props.onAreaMenu && <div data-explorer-area-strip aria-hidden className="h-8 shrink-0" />}
        </div>
        {deleting !== null && (
          <ExplorerDeleteConfirm copy={copy} name={baseName(deleting)} onCancel={cancelEdit} onConfirm={() => actions.confirmDelete(deleting)} />
        )}
      </div>
    </ExplorerProvider>
  );
};
