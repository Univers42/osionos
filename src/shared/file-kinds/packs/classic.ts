/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   classic.ts                                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { FileIconLayer } from "../types";

/**
 * Classic is today's ExplorerRowIcon output (FI-8): outline Folder / FolderOpen for
 * directories, FileCode2 in the language's accent for files. The page glyph (the
 * item's own icon, else FileText) stays with the row component — it is the item's
 * own icon, the first rung of FI-3, not a pack's decision. This layer is also the
 * generic fallback under every other pack, and the whole look under forced-colors
 * (FI-10), where the glyph draws in currentColor.
 */
export const CLASSIC_LAYER: FileIconLayer = {
  genericFile: { kind: "glyph", glyph: "file-code", tint: "language" },
  genericFolder: {
    closed: { kind: "glyph", glyph: "folder" },
    open: { kind: "glyph", glyph: "folder-open" },
  },
};
