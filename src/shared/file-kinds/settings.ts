/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   settings.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/** The file-icons choice stored inside the appearance object (FI-17, FI-21).
 *  Modern is the default — the owner's "most modern … by default"; Classic stays
 *  one control away in Settings › Appearance › File icons. */
export const FILE_ICON_PACKS = ["modern", "classic", "emoji"] as const;
export type FileIconPack = (typeof FILE_ICON_PACKS)[number];

export const FILE_ICON_VARIANTS = ["colour", "mono"] as const;
export type FileIconVariant = (typeof FILE_ICON_VARIANTS)[number];

export interface FileIconsSetting {
  readonly pack: FileIconPack;
  readonly variant: FileIconVariant;
}

export const DEFAULT_FILE_ICONS: FileIconsSetting = { pack: "modern", variant: "colour" };

export const FILE_ICON_PACK_LABELS: Record<FileIconPack, string> = {
  modern: "Modern",
  classic: "Classic",
  emoji: "Emoji",
};

export const FILE_ICON_VARIANT_LABELS: Record<FileIconVariant, string> = {
  colour: "Colour",
  mono: "Monochrome",
};

/** FI-18: a stored value naming a pack or variant that is gone falls back to the
 *  default field by field and never throws. */
export function parseFileIcons(value: unknown): FileIconsSetting {
  const stored: Record<string, unknown> =
    value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const pack = FILE_ICON_PACKS.find((candidate) => candidate === stored.pack) ?? DEFAULT_FILE_ICONS.pack;
  const variant = FILE_ICON_VARIANTS.find((candidate) => candidate === stored.variant) ?? DEFAULT_FILE_ICONS.variant;
  return { pack, variant };
}
