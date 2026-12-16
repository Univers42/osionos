/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   editorActions.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/11/26 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
  duplicateSelection, matchInternalCopy, pastePlainSelection, pasteSelection, readClipboardText,
} from "@/features/block-editor/model/blockClipboard";
import { findBlockLocation, moveBlockInTree } from "@/features/block-editor/model/blockContextMenu.helpers";
import { useBlockSelection } from "@/features/block-editor/model/blockSelectionStore";
import { pageHandleFor, type EditorHandle } from "@/features/block-editor/model/editorCommandBus";
import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import type { MenuAction } from "../menuTypes";
import { activeTab } from "./menuActions";
import { hasRememberedTextSelection, isField, rememberedEditable, restoreRememberedEditable } from "./editableFocus";

type RowSpec = Pick<MenuAction, "id" | "label" | "accelerator" | "separatorAfter">;
type BlockOperation = (handle: EditorHandle, ids: readonly string[]) => void;

interface EditorTarget {
  handle: EditorHandle;
  ids: readonly string[];
}

/**
 * The page editor of the ACTIVE tab, or null when that tab holds none. Resolved
 * through pageHandleFor, never useEditorCommandBus.active: `active` is cleared
 * only on unmount, so it can name an editor in a tab that is not showing.
 */
export function activeEditor(): EditorHandle | null {
  const tab = activeTab();
  return tab ? pageHandleFor(tab.pageId) : null;
}

/** The active editor and its selected blocks; null while no block is selected. */
function selectedBlocks(): EditorTarget | null {
  const handle = activeEditor();
  if (!handle) return null;
  const ids = useBlockSelection.getState().selectedIdsFor(handle.sourceKey);
  return ids.length > 0 ? { handle, ids } : null;
}

/** The block the remembered caret sits in, when it is one of the active editor's. */
function caretBlockId(handle: EditorHandle): string | null {
  const target = rememberedEditable();
  if (!target || isField(target.element)) return null;
  const pageId = target.element.closest("[data-page-id]")?.getAttribute("data-page-id");
  const blockId = target.element.closest("[data-block-id]")?.getAttribute("data-block-id");
  return pageId === handle.pageId && blockId ? blockId : null;
}

/** The editor of the page the remembered editable sits in; a kept tab holds it mounted. */
function rememberedEditor(): EditorHandle | null {
  const target = rememberedEditable();
  const pageId = target?.element.closest("[data-page-id]")?.getAttribute("data-page-id");
  return pageId ? pageHandleFor(pageId) : null;
}

/**
 * Undo or Redo: the structural history of the editor the user was in (the
 * remembered one, else the active tab's), otherwise the browser's native text
 * history on the editable focus hands back. Enabled while any editor or field
 * is there to act on — typing is undone natively, so an empty structural
 * history never disables the row (useBlockHistory).
 */
export function historyAction(row: RowSpec, kind: "undo" | "redo"): MenuAction {
  const structural = (handle: EditorHandle): boolean => (kind === "undo" ? handle.canUndo() : handle.canRedo());
  return {
    ...row,
    refocusEditor: true,
    disabled: () => activeEditor() === null && rememberedEditable() === null,
    disabledReason: "Focus an editor or a text field first",
    run: () => {
      const handle = rememberedEditor() ?? activeEditor();
      if (handle && structural(handle)) {
        if (kind === "undo") handle.undo();
        else handle.redo();
        return;
      }
      if (handle || rememberedEditable()) document.execCommand(kind);
    },
  };
}

/**
 * Cut, Copy or Delete: the selected blocks when there are any, else the text
 * selection the remembered editable held before the menu opened. Disabled
 * with a reason while nothing is selected anywhere.
 */
export function selectionAction(row: RowSpec, operate: BlockOperation, textCommand: "cut" | "copy" | "delete"): MenuAction {
  return {
    ...row,
    refocusEditor: true,
    disabled: () => selectedBlocks() === null && !hasRememberedTextSelection(),
    disabledReason: "Select text or blocks first",
    run: () => {
      const target = selectedBlocks();
      if (target) operate(target.handle, target.ids);
      else if (hasRememberedTextSelection()) document.execCommand(textCommand);
    },
  };
}

/** Tell the user the browser refused the clipboard read, and where Paste still works. */
function pasteRefused(): void {
  useToastStore.getState().push({ kind: "info", title: "Paste isn't available here — use Ctrl+V" });
}

/** Paste at the caret of the remembered editable, as plain text. */
function insertAtCaret(text: string): void {
  restoreRememberedEditable();
  document.execCommand("insertText", false, text);
}

/**
 * Where a paste lands: selected blocks take the block clipboard; a field or a
 * text selection takes text at the caret; a caret in a block takes single-line
 * text at the caret and anything block-shaped (an internal copy, several
 * lines) after the block; no caret at all appends to the active page.
 */
async function pasteForTarget(plain: boolean): Promise<void> {
  const handle = activeEditor();
  const selected = selectedBlocks();
  if (handle && selected) {
    await (plain ? pastePlainSelection : pasteSelection)(handle, selected.ids);
    return;
  }
  const remembered = rememberedEditable();
  const caret = handle ? caretBlockId(handle) : null;
  const text = await readClipboardText();
  if (remembered && (isField(remembered.element) || hasRememberedTextSelection() || !caret)) {
    if (text) insertAtCaret(text);
    return;
  }
  if (remembered && caret && text && !text.includes("\n") && !matchInternalCopy(text)) {
    insertAtCaret(text);
    return;
  }
  if (handle) await (plain ? pastePlainSelection : pasteSelection)(handle, caret ? [caret] : []);
}

/** Paste (rich or plain) onto whatever the menu remembers: blocks, a caret, or a field. */
export function pasteAction(row: RowSpec, plain: boolean): MenuAction {
  return {
    ...row,
    refocusEditor: true,
    disabled: () => activeEditor() === null && rememberedEditable() === null,
    disabledReason: "Open a page or focus a text field first",
    run: () => { void pasteForTarget(plain).catch(pasteRefused); },
  };
}

/** Duplicate: the selected blocks, else the block the remembered caret sits in. */
export function duplicateAction(row: RowSpec): MenuAction {
  const target = (): EditorTarget | null => {
    const selected = selectedBlocks();
    if (selected) return selected;
    const handle = activeEditor();
    const caret = handle ? caretBlockId(handle) : null;
    return handle && caret ? { handle, ids: [caret] } : null;
  };
  return {
    ...row,
    refocusEditor: true,
    disabled: () => target() === null,
    disabledReason: "Select blocks, or place the caret in a block",
    run: () => {
      const chosen = target();
      if (chosen) duplicateSelection(chosen.handle, chosen.ids);
    },
  };
}

/** True when the single selected block has a neighbour to swap with in `direction`. */
function canMove(target: EditorTarget, direction: "up" | "down"): boolean {
  if (target.ids.length !== 1) return false;
  const location = findBlockLocation(target.handle.getContent(), target.ids[0]);
  if (!location) return false;
  return direction === "up" ? location.index > 0 : location.index < location.siblings.length - 1;
}

/** Move the one selected block (else the caret's block) past its neighbour; disabled at either end. */
export function moveAction(row: RowSpec, direction: "up" | "down"): MenuAction {
  const movable = (): EditorTarget | null => {
    const selected = selectedBlocks();
    const handle = activeEditor();
    const caret = handle && !selected ? caretBlockId(handle) : null;
    const target = selected ?? (handle && caret ? { handle, ids: [caret] } : null);
    return target && canMove(target, direction) ? target : null;
  };
  return {
    ...row,
    refocusEditor: true,
    disabled: () => movable() === null,
    disabledReason: "Select one block with a neighbour, or place the caret in a block",
    run: () => {
      const target = movable();
      if (target) target.handle.updateContent(moveBlockInTree(target.handle.getContent(), target.ids[0], direction).blocks);
    },
  };
}

/** Select all: the remembered field's text, else every block of the editor the user was in. */
export function selectAllAction(row: RowSpec): MenuAction {
  return {
    ...row,
    refocusEditor: true,
    disabled: () => activeEditor() === null && rememberedEditable() === null,
    disabledReason: "Open a page or focus a text field first",
    run: () => {
      const remembered = rememberedEditable();
      if (remembered && isField(remembered.element)) {
        restoreRememberedEditable();
        remembered.element.setSelectionRange(0, remembered.element.value.length);
        return;
      }
      const handle = rememberedEditor() ?? activeEditor();
      if (handle) {
        handle.selectAll();
        return;
      }
      if (remembered) {
        restoreRememberedEditable();
        document.execCommand("selectAll");
      }
    },
  };
}
