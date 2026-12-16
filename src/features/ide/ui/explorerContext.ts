/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   explorerContext.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { createContext, useContext, type ComponentType } from "react";

import type { DirState, ExplorerRow, ExplorerRowKind } from "../model/explorerRows";

/** What the tree needs from where it runs. The app passes its stores; a page the node serves has
 *  none (editor on disk, F2), and the defaults draw a plain file tree. */
export type ExplorerHost = {
  useIsActive(pageId: string): boolean;
  beginDrag(pageId: string): void;
  endDrag(): void;
  PageGlyph?: ComponentType<{ pageId: string }>;
  /** How a dragged row is named to a drop. Absent: by its path, as the app's own tree does. */
  drags?: ExplorerDrags;
  /** A person began dragging this file's row: the host may follow the drag to its end on `row`. */
  fileDrag?: (rel: string, row: EventTarget) => void;
};

/** What a row's drag carries and which drops this tree takes. The app's tree names a row by its
 *  path and its page; a tree framed by another origin (the folders of this computer) must hand
 *  out neither, so it swaps this for a ledger that carries a one-time token (groot ADR 0099). */
export type ExplorerDrags = {
  /** Whether the drag also names the row's page in text/plain, for a drop on a pane. */
  namesPage: boolean;
  /** The value a row's dragstart puts under EXPLORER_DRAG_MIME. `trusted`: a person's own gesture. */
  start(rel: string, trusted: boolean): string;
  /** Whether a drag now over this tree may be dropped on it. */
  accepts(): boolean;
  /** The row a drop carrying `value` moves, or null when this tree does not take it. */
  claim(value: string): string | null;
  /** `dropEffect`: what the drag's dragend reports; "none" when it landed nowhere. */
  end(dropEffect?: string): void;
  /** Rows dragged from another frame of this window, named by a token main redeems (groot MW70). */
  foreign?: ForeignDrops;
};

export type ForeignDrops = {
  /** Whether a foreign drag over this tree may be dropped here now. */
  accepts(): boolean;
  /** Hands `token` to main, to land in `toDir`: a copy, or else a move. False: this folder's own
   *  drag, which only the same-frame path moves (MW75). */
  drop(token: string, toDir: string, copy: boolean): boolean;
};

export const PATH_DRAGS: ExplorerDrags = { namesPage: true, start: (rel) => rel, accepts: () => true, claim: (value) => value || null, end: () => undefined };

const useNeverActive = (): boolean => false;
const noDrag = (): void => undefined;
export const PLAIN_EXPLORER_HOST: ExplorerHost = { useIsActive: useNeverActive, beginDrag: noDrag, endDrag: noDrag };

/** The words that differ between a cloud workspace and a folder on a computer. */
export type ExplorerCopy = {
  toolbar: string;
  loading: string;
  errorTitle: string;
  emptyTitle: string;
  deleteQuestion(name: string): string;
  deleteAction: string;
};

export const WORKSPACE_EXPLORER_COPY: ExplorerCopy = {
  toolbar: "Files",
  loading: "Loading workspace files…",
  errorTitle: "Could not read the workspace folder",
  emptyTitle: "This workspace folder is empty",
  deleteQuestion: (name) => `Move “${name}” to the trash? A folder goes with everything inside. Restore it from Archived files.`,
  deleteAction: "Move to trash",
};

export type ExplorerPending =
  | { type: "create"; parent: string; kind: "file" | "dir" }
  | { type: "rename"; rel: string }
  | { type: "delete"; rel: string };

/** Interaction state shared by the recursive rows, so props do not fan out
 *  through every level of the tree. */
export type ExplorerContextValue = {
  dirs: Readonly<Record<string, DirState>>;
  expanded: ReadonlySet<string>;
  /** The one row with tabIndex 0 (roving tabindex). */
  tabbableRel: string;
  /** Resolves a row's (rel, kind) to its page ID, if any. Undefined when the
   *  explorer is used without a workspace (sandbox) or for non-page rows. */
  pageIdOf: ((rel: string, kind: ExplorerRowKind) => string | undefined) | undefined;
  pending: ExplorerPending | null;
  focusRow(rel: string): void;
  activate(rel: string, row: ExplorerRow): void;
  submitCreate(name: string): void;
  submitRename(rel: string, name: string): void;
  cancelEdit(): void;
  moveTo(fromRel: string, targetDir: string): void;
  retry(dir: string): void;
  /** Opens the page actions menu for the given row. The host widget wires the
   *  actual PageContextMenu; the explorer only reports the request. */
  openMenu(rel: string, row: ExplorerRow, at: { x: number; y: number }): void;
  host: ExplorerHost;
};

const ExplorerContext = createContext<ExplorerContextValue | null>(null);
export const ExplorerProvider = ExplorerContext.Provider;

export function useExplorer(): ExplorerContextValue {
  const value = useContext(ExplorerContext);
  if (!value) throw new Error("useExplorer must be used inside <WorkspaceExplorer>");
  return value;
}
