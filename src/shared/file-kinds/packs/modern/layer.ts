/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   layer.ts                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { FileIconLayer, FileIconRef, FolderIconPair } from "../../types";
import { MODERN_COMPOUNDS, MODERN_EXTENSIONS, MODERN_LANGUAGES } from "./kindExtensions.generated";
import { MODERN_FOLDER_NAMES } from "./kindFolders.generated";
import { MODERN_FILE_NAMES } from "./kindNames.generated";

/**
 * Builds the Modern layer from the generated Material tables (FI-4). Pure: `urlOf`
 * supplies the asset URL per kind, so the resolver table test runs under node with
 * synthetic URLs while index.ts binds the real hashed build assets. A kindId IS the
 * Material icon name; its SVG is `<kind>.svg`, an open folder `<kind>-open.svg`.
 */

const image = (url: string): FileIconRef => ({ kind: "image", url });

// Material matches a folder name with these prefix/suffix variants too
// (folderGenerator.ts extendFolderNames): src, .src, _src, -src, __src__.
const FOLDER_AFFIXES: readonly (readonly [string, string])[] = [["", ""], [".", ""], ["_", ""], ["-", ""], ["__", "__"]];

function mapOf(record: Readonly<Record<string, string>>, urlOf: (kind: string) => string): Map<string, FileIconRef> {
  return new Map(Object.entries(record).map(([key, kind]) => [key, image(urlOf(kind))]));
}

export function modernLayer(urlOf: (kind: string) => string): FileIconLayer {
  const folders = new Map<string, FolderIconPair>();
  for (const [name, kind] of Object.entries(MODERN_FOLDER_NAMES)) {
    const pair: FolderIconPair = { closed: image(urlOf(kind)), open: image(urlOf(`${kind}-open`)) };
    for (const [prefix, suffix] of FOLDER_AFFIXES) folders.set(`${prefix}${name}${suffix}`, pair);
  }
  return {
    byName: mapOf(MODERN_FILE_NAMES, urlOf),
    byCompound: mapOf(MODERN_COMPOUNDS, urlOf),
    byExtension: mapOf(MODERN_EXTENSIONS, urlOf),
    byLanguage: mapOf(MODERN_LANGUAGES, urlOf),
    folders,
    genericFile: image(urlOf("file")),
    genericFolder: { closed: image(urlOf("folder")), open: image(urlOf("folder-open")) },
  };
}
