/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   types.ts                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/** What a resolved file icon is. `image` is a build asset URL (built-in packs) or a
 *  sanitised data: URL (user packs, unit 2); it is always drawn as <img> or a CSS mask,
 *  never inlined as markup (FI-5, FI-11). `glyph` is today's lucide outline (Classic).
 *  `tint: "language"` means the glyph takes the language's brand accent pulled toward
 *  the theme ink — the Classic file look. */
export type FileGlyph = "folder" | "folder-open" | "file-code" | "file-text";

export type FileIconRef =
  | { readonly kind: "image"; readonly url: string }
  | { readonly kind: "glyph"; readonly glyph: FileGlyph; readonly tint?: "language" }
  | { readonly kind: "emoji"; readonly char: string };

export interface FolderIconPair {
  readonly closed: FileIconRef;
  readonly open: FileIconRef;
}

/**
 * One source of icons, searched as a whole before the next layer (FI-3). The resolver
 * takes an ORDERED list: unit 2 prepends the user-override layer (exact name, then
 * extension) ahead of the active pack; the Classic layer sits last as the generic
 * fallback. Within a layer the rungs are exact name → compound extension (longest
 * first) → extension; the language-id and generic rungs run after every layer.
 * Folders use the same chain through `folders` (named) and `genericFolder`.
 */
export interface FileIconLayer {
  readonly byName?: ReadonlyMap<string, FileIconRef>;
  readonly byCompound?: ReadonlyMap<string, FileIconRef>;
  readonly byExtension?: ReadonlyMap<string, FileIconRef>;
  readonly byLanguage?: ReadonlyMap<string, FileIconRef>;
  readonly folders?: ReadonlyMap<string, FolderIconPair>;
  readonly genericFile?: FileIconRef;
  readonly genericFolder?: FolderIconPair;
}
