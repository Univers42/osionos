/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   WorkspaceExplorerRow.tsx                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { PAGE_FILE_SUFFIX } from "../model/pageFileNames";
import { parentOf } from "../model/workspacePath";
import React from "react";

import { clickActivates } from "../model/explorerKeys";
import type { VisibleItem } from "../model/explorerRows";
import { PATH_DRAGS, useExplorer, type ExplorerDrags } from "./explorerContext";
import { IdeInlineInput } from "./IdeInlineInput";
import { ExplorerRowIcon } from "./ExplorerRowIcon";
import { DRAG_TOKEN_MIME, dropForeign, effectsOf, takesForeign } from "./explorerForeignDrops";

export const EXPLORER_DRAG_MIME = "application/x-osio-workspace-path";
/** Height the virtualizer assumes before a line is measured: the sidebar page row's 28px. */
export const EXPLORER_ROW_HEIGHT_PX = 28;
// The sidebar page row's indent grid (SidebarNavItem: 10px + 12px per level), so a
// file row at depth 0 starts where a page row does.
const INDENT_BASE_PX = 10;
const INDENT_STEP_PX = 12;
const indentOf = (level: number) => ({ paddingLeft: INDENT_BASE_PX + (level - 1) * INDENT_STEP_PX });

// The sidebar page row's look (SidebarNavItem in the kit), so the tree and the
// Recents above it read as one list. The kit row spells its 6px radius and 28px
// height as literals, so they are repeated here until it moves to a token;
// explorerRows.spec.mjs fails if the two lists drift apart.
const ROW =
  "flex h-7 cursor-pointer select-none items-center gap-2 rounded-[6px] pr-2 text-base font-medium transition-colors duration-(--osio-dur-fast)";
const ROW_ACTIVE = "bg-[var(--osio-bg-muted)] text-[var(--osio-fg-default)]";
const ROW_IDLE = "text-[var(--osio-fg-muted)] hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)]";
/** Where the virtualized list puts one line: its index, its offset, and the callback
 *  that measures its real height. */
export type LinePlacement = { index: number; start: number; measure: (node: Element | null) => void };

const placed = (placement?: LinePlacement): {
  ref?: React.RefCallback<HTMLLIElement>;
  "data-index"?: number;
  style?: React.CSSProperties;
} => {
  if (!placement) return {};
  const { index, start, measure } = placement;
  return {
    ref: measure,
    "data-index": index,
    style: { position: "absolute", top: 0, left: 0, width: "100%", transform: `translateY(${start}px)` },
  };
};

// The focus ring is the global :focus-visible rule on the li (it has a tabindex); the
// radius makes that ring follow the row's corners. The li is as wide as its overflow:auto
// scroller, so the rule's outside 1px offset would be clipped left and right: the ring is
// drawn 2px inside instead. Inline, because an unlayered rule beats every utility class.
const ROW_FOCUS = "list-none rounded-[6px]";
const RING_INSET = { outlineOffset: -2 } as const;

/** Every flavour a row's dragstart writes, and nothing else: the page's id rides along only where
 *  the tree's drags say a drop may learn it. */
export function rowDragData(drags: ExplorerDrags, rel: string, pageId: string | undefined, trusted: boolean): Array<[string, string]> {
  const data: Array<[string, string]> = [[EXPLORER_DRAG_MIME, drags.start(rel, trusted)]];
  // The same token, for a drop in another frame of the window (groot MW69); never text/plain (MW76).
  if (drags.foreign) data.push([DRAG_TOKEN_MIME, data[0][1]]);
  if (pageId && drags.namesPage) data.push(["text/plain", pageId]);
  return data;
}

/** The row a drop moves: none for a drop a script made, even one carrying the right token (MW88). */
export function droppedRow(drags: ExplorerDrags, data: Pick<DataTransfer, "getData">, trusted: boolean): string | null {
  return trusted ? drags.claim(data.getData(EXPLORER_DRAG_MIME)) : null;
}

type DragOverLike = { altKey: boolean; preventDefault(): void; dataTransfer: { types: readonly string[]; dropEffect: string } };

/** Takes a drag over a row or the tree's empty space; false when it may not land here. Only a
 *  foreign drag gets an effect: the frame's own allows "move" alone, so "copy" would drop nothing (MW91). */
export function acceptsDragOver(drags: ExplorerDrags, event: DragOverLike): boolean {
  const own = event.dataTransfer.types.includes(EXPLORER_DRAG_MIME) && drags.accepts();
  if (!own && !takesForeign(drags, event.dataTransfer.types)) return false;
  event.preventDefault();
  if (!own) event.dataTransfer.dropEffect = event.altKey ? "copy" : "move";
  return true;
}

/** Drag source + drop target props for one row; a drop lands in the row itself
 *  when it is a folder, otherwise in its folder. */
function useRowDnd(rel: string, dropDir: string, renaming: boolean, pageId: string | undefined) {
  const { moveTo, host } = useExplorer();
  const drags = host.drags ?? PATH_DRAGS;
  const [dragOver, setDragOver] = React.useState(false);
  const props = {
    draggable: !renaming,
    onDragStart: (event: React.DragEvent) => {
      if (event.nativeEvent.isTrusted && rel !== dropDir) host.fileDrag?.(rel, event.currentTarget);
      for (const [flavour, value] of rowDragData(drags, rel, pageId, event.nativeEvent.isTrusted)) event.dataTransfer.setData(flavour, value);
      event.dataTransfer.effectAllowed = effectsOf(drags);
      if (pageId && drags.namesPage) host.beginDrag(pageId);
    },
    onDragOver: (event: React.DragEvent) => {
      if (acceptsDragOver(drags, event)) setDragOver(true);
    },
    onDragLeave: () => setDragOver(false),
    onDrop: (event: React.DragEvent) => {
      event.preventDefault();
      event.stopPropagation();
      setDragOver(false);
      const from = droppedRow(drags, event.dataTransfer, event.nativeEvent.isTrusted);
      if (from && from !== rel && parentOf(from) !== dropDir) moveTo(from, dropDir);
      else if (!from) dropForeign(drags, event, dropDir);
    },
    onDragEnd: (event: React.DragEvent) => { drags.end(event.dataTransfer.dropEffect); host.endDrag(); },
  };
  return { props, dragOver };
}

/** One treeitem. The tree is flat: aria-level/setsize/posinset carry the nesting. */
export const WorkspaceExplorerRow: React.FC<{ item: VisibleItem; placement?: LinePlacement }> = ({ item, placement }) => {
  const ctx = useExplorer();
  const { rel, row, level } = item;
  const isDir = row.kind === "dir";
  const open = isDir && ctx.expanded.has(rel);
  const renaming = ctx.pending?.type === "rename" && ctx.pending.rel === rel;
  const pageId = row.pageFile ? ctx.pageIdOf?.(`${rel}${PAGE_FILE_SUFFIX}`, "page") : ctx.pageIdOf?.(rel, row.kind);
  const active = ctx.host.useIsActive(pageId ?? "");
  const dnd = useRowDnd(rel, isDir ? rel : item.parentRel, renaming, pageId);
  const line = placed(placement);

  const onContextMenu = (event: React.MouseEvent): void => {
    if (renaming) return;
    event.preventDefault();
    event.stopPropagation();
    ctx.openMenu(rel, row, { x: event.clientX, y: event.clientY });
  };

  return (
    <li
      {...line}
      style={{ ...(line.style ?? {}), ...RING_INSET }}
      role="treeitem"
      // Chrome computed no name from the row's text (live a11y snapshot: bare
      // "treeitem", 2026-10-26), so screen readers announced nothing.
      aria-label={row.label || "Untitled"}
      data-rel={rel}
      aria-level={level}
      aria-setsize={item.setSize}
      aria-posinset={item.posInSet}
      aria-expanded={isDir ? open : undefined}
      aria-selected={active}
      tabIndex={ctx.tabbableRel === rel ? 0 : -1}
      onFocus={(event) => { if (event.target === event.currentTarget) ctx.focusRow(rel); }}
      className={ROW_FOCUS}
    >
      <div
        {...dnd.props}
        onClick={(event) => { if (clickActivates(event.detail, row.kind)) ctx.activate(rel, row); }}
        onContextMenu={onContextMenu}
        style={indentOf(level)}
        className={`${ROW} ${active ? ROW_ACTIVE : ROW_IDLE}${dnd.dragOver ? " outline outline-1 -outline-offset-1 outline-[var(--osio-accent)]" : ""}`}
      >
        <ExplorerRowIcon item={item} open={open} pageId={pageId} />
        {renaming ? (
          <IdeInlineInput
            initialValue={row.name}
            label={`Rename ${row.name}`}
            placeholder="Rename"
            onSubmit={(name) => ctx.submitRename(rel, name)}
            onCancel={ctx.cancelEdit}
          />
        ) : (
          <span className="min-w-0 flex-1 truncate text-left">{row.label || "Untitled"}</span>
        )}
      </div>
    </li>
  );
};

/** Loading / error line of an expanded folder whose rows are not there yet. */
export const ExplorerStatusRow: React.FC<{ dir: string; level: number; placement?: LinePlacement }> = ({ dir, level, placement }) => {
  const ctx = useExplorer();
  const state = ctx.dirs[dir];
  return (
    <li {...placed(placement)} role="none">
      <div style={indentOf(level)} className="flex min-h-7 flex-wrap items-center gap-x-1 pr-2 text-xs text-[var(--osio-fg-muted)]">
        {state?.status === "error" ? (
          <>
            Could not read this folder: {state.message}{" "}
            <button type="button" onClick={() => ctx.retry(dir)} className="rounded-xs underline hover:text-[var(--osio-fg-default)]">Retry</button>
          </>
        ) : "Loading…"}
      </div>
    </li>
  );
};

/** One muted line in an expanded folder that holds nothing (the Private / Shared hints). */
export const ExplorerHintRow: React.FC<{ text: string; level: number; placement?: LinePlacement }> = ({ text, level, placement }) => (
  <li {...placed(placement)} role="none">
    <div style={indentOf(level)} className="py-[3px] pr-2 text-xs text-[var(--osio-code-fg-muted)]">{text}</div>
  </li>
);

/** The inline name input of a pending create, first among its folder's rows. */
export const ExplorerCreateRow: React.FC<{ level: number; kind: "file" | "dir"; placement?: LinePlacement }> = ({ level, kind, placement }) => {
  const ctx = useExplorer();
  const label = kind === "dir" ? "New folder name" : "New file name";
  const line = placed(placement);
  return (
    <li {...line} role="none" style={{ ...(line.style ?? {}), ...indentOf(level) }} className="flex h-7 items-center pr-2">
      <IdeInlineInput label={label} placeholder={label} onSubmit={ctx.submitCreate} onCancel={ctx.cancelEdit} />
    </li>
  );
};
