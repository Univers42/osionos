/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   editMenu.ts                                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/11/26 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/11/26 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { copySelection, cutSelection, deleteSelection } from "@/features/block-editor/model/blockClipboard";
import type { MenuGroup } from "../menuTypes";
import { duplicateAction, historyAction, pasteAction, selectionAction } from "./editorActions";
import { palette } from "./menuActions";

/**
 * Edit: history, clipboard and block actions on the editable that held focus
 * before the menu opened — the active tab's page editor or a text field —
 * then the two palettes. Every accelerator here is a chord the automations
 * bind by default (defaultAutomations.ts:13-31).
 */
export function editMenu(): MenuGroup {
  return {
    id: "edit", label: "Edit", items: [
      historyAction({ id: "edit.undo", label: "Undo", accelerator: "Ctrl+Z" }, "undo"),
      historyAction({ id: "edit.redo", label: "Redo", accelerator: "Ctrl+Shift+Z", separatorAfter: true }, "redo"),
      selectionAction({ id: "edit.cut", label: "Cut", accelerator: "Ctrl+X" }, cutSelection, "cut"),
      selectionAction({ id: "edit.copy", label: "Copy", accelerator: "Ctrl+C" }, copySelection, "copy"),
      pasteAction({ id: "edit.paste", label: "Paste", accelerator: "Ctrl+V" }, false),
      pasteAction({ id: "edit.paste-plain", label: "Paste without formatting", accelerator: "Ctrl+Shift+V", separatorAfter: true }, true),
      duplicateAction({ id: "edit.duplicate", label: "Duplicate", accelerator: "Ctrl+D" }),
      selectionAction({ id: "edit.delete", label: "Delete", accelerator: "Del", separatorAfter: true }, deleteSelection, "delete"),
      { id: "edit.find", label: "Find pages…", accelerator: "⌘K", run: () => palette().openSearch() },
      { id: "edit.command", label: "Run command…", accelerator: "⌘⇧P", run: () => palette().openCommand() },
    ],
  };
}
