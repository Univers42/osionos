/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   userOverrides.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { FileIconLayer, FileIconRef, FolderIconPair } from "./types";

export type Match = "extension" | "name" | "folder";
export interface Override {
  match: Match;
  value: string;
  source: string;
  icon: string;
}
export type Catalogue = ReadonlyMap<string, FileIconRef>;

export function matchKey(match: Match, value: string): string {
  const key = value.trim().toLowerCase();
  return match === "extension" ? key.replace(/^\./, "") : key;
}

export function isEmoji(value: string): boolean {
  // Caveat: unusually long joined sequences are excluded to bound frame input.
  return value.length <= 32 && /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\u200d|\ufe0f)+$/u.test(value);
}

export function overrideLayer(rows: readonly Override[], active: Catalogue, packs: ReadonlyMap<string, Catalogue>): FileIconLayer {
  const byName = new Map<string, FileIconRef>();
  const byExtension = new Map<string, FileIconRef>();
  const byCompound = new Map<string, FileIconRef>();
  const folders = new Map<string, FolderIconPair>();
  for (const { match, value, source, icon } of rows) {
    const key = matchKey(match, value);
    const ref: FileIconRef | undefined = source === "emoji" && isEmoji(icon)
      ? { kind: "emoji", char: icon }
      : (source === "active" ? active : packs.get(source))?.get(icon);
    if (!ref || !key) continue;
    if (match === "folder") folders.set(key, { closed: ref, open: ref });
    else if (match === "name") byName.set(key, ref);
    else (key.includes(".") ? byCompound : byExtension).set(key, ref);
  }
  return { byName, byExtension, byCompound: byCompound.size ? byCompound : undefined, folders };
}
