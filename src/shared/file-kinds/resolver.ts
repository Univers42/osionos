/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   resolver.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { languageForFileName } from "@/features/ide/model/ideLanguages";

import { compoundSuffixes, fileBaseName, fileExtension } from "./nameParser";
import type { FileIconLayer, FileIconRef, FolderIconPair } from "./types";

// The last-resort look is today's: a code-file glyph in the language's accent, an
// outline folder. Every pack layer normally provides its own generic before this.
const GENERIC_FILE: FileIconRef = { kind: "glyph", glyph: "file-code", tint: "language" };
const GENERIC_FOLDER: FolderIconPair = {
  closed: { kind: "glyph", glyph: "folder" },
  open: { kind: "glyph", glyph: "folder-open" },
};

function fileFromLayer(layer: FileIconLayer, base: string): FileIconRef | undefined {
  const exact = layer.byName?.get(base);
  if (exact) return exact;
  if (layer.byCompound) {
    for (const suffix of compoundSuffixes(base)) {
      const hit = layer.byCompound.get(suffix);
      if (hit) return hit;
    }
  }
  return layer.byExtension?.get(fileExtension(base));
}

function folderFromLayers(layers: readonly FileIconLayer[], base: string, open: boolean): FileIconRef {
  for (const layer of layers) {
    const pair = layer.folders?.get(base);
    if (pair) return open ? pair.open : pair.closed;
  }
  for (const layer of layers) {
    if (layer.genericFolder) return open ? layer.genericFolder.open : layer.genericFolder.closed;
  }
  return open ? GENERIC_FOLDER.open : GENERIC_FOLDER.closed;
}

/**
 * Resolve a name to its icon (FI-3). Precedence: each layer in order (the item's own
 * page icon is handled by the row component before this call; unit 2's user overrides
 * are the first layer) — exact name, compound extension longest first, extension —
 * then the language id rung, then the first generic. The registry only READS the
 * language id (FI-1); it never decides it. Case rule: keys and names are lowercase.
 */
export function resolveFileIcon(
  layers: readonly FileIconLayer[],
  name: string,
  isFolder: boolean,
  open: boolean,
): FileIconRef {
  const base = fileBaseName(name);
  if (isFolder) return folderFromLayers(layers, base, open);
  for (const layer of layers) {
    const hit = fileFromLayer(layer, base);
    if (hit) return hit;
  }
  const languageId = languageForFileName(name).id;
  for (const layer of layers) {
    const hit = layer.byLanguage?.get(languageId);
    if (hit) return hit;
  }
  for (const layer of layers) {
    if (layer.genericFile) return layer.genericFile;
  }
  return GENERIC_FILE;
}
