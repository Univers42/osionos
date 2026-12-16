/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ExplorerRowIcon.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, FileCode2, FileText, Folder, FolderOpen } from "lucide-react";

import { resolveFileIcon } from "@/shared/file-kinds/resolver";
import type { FileIconRef } from "@/shared/file-kinds/types";
import { useExplorer } from "./explorerContext";
import { useFileIcons } from "./useFileIcons";
import type { VisibleItem } from "../model/explorerRows";
import { languageForFileName } from "../model/ideLanguages";

// A language's brand colour pulled toward the theme's ink: the brand alone vanished on one theme or
// the other (C's grey and Markdown's navy on dark, JavaScript's yellow on light).
const glyphInk = (accent: string): string => `color-mix(in oklab, ${accent} 55%, var(--osio-fg-default))`;

// Same icon box as SidebarNavItem so a file row and a page row line up.
const GLYPH_BOX = "flex h-[22px] w-[22px] shrink-0 items-center justify-center opacity-70";
// Tucks the chevron slot toward its icon: the row's gap-2 is wider than a tree wants.
const CHEVRON_SLOT = "-mr-1 w-3.5 shrink-0";

const GLYPHS = { folder: Folder, "folder-open": FolderOpen, "file-code": FileCode2, "file-text": FileText } as const;

// FI-10: mono is a CSS mask over currentColor — a filter cannot reach currentColor, and
// the mask recolours any image icon, built-in or a user upload (unit 2).
const maskStyle = (url: string): React.CSSProperties => ({
  backgroundColor: "currentColor",
  maskImage: `url("${url}")`,
  WebkitMaskImage: `url("${url}")`,
  maskSize: "contain",
  maskRepeat: "no-repeat",
  maskPosition: "center",
});

// Caveat: masks follow the platform emoji font at first use. A font change
// needs a reload. Older custom emoji are redrawn after eviction.
const emojiMasks = new Map<string, string>();

function emojiMask(char: string): string | undefined {
  const existing = emojiMasks.get(char);
  if (existing) return existing;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  context.font = "48px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(char, 32, 32);
  const url = canvas.toDataURL();
  if (emojiMasks.size >= 256) emojiMasks.delete(emojiMasks.keys().next().value ?? "");
  emojiMasks.set(char, url);
  return url;
}

function MonoEmoji({ char }: { char: string }) {
  const [mask, setMask] = useState<string>();
  useEffect(() => { setMask(emojiMask(char)); }, [char]);
  return (
    <span aria-hidden="true" className="h-4 w-4" style={mask ? maskStyle(mask) : undefined}>
      <span className={mask ? "invisible" : undefined}>{char}</span>
    </span>
  );
}

/** One resolved icon in the row's box. Every icon is decorative (FI-9): the row's
 *  accessible name is the file name, never "file folder" before it. */
const FileIcon: React.FC<{ icon: FileIconRef; name: string; mono: boolean; plainInk: boolean }> = ({ icon, name, mono, plainInk }) => {
  if (icon.kind === "glyph") {
    const Glyph = GLYPHS[icon.glyph];
    // The accent is the colour look only: mono and forced-colors draw in currentColor.
    const accent = icon.tint === "language" && !plainInk && !mono ? glyphInk(languageForFileName(name).accent) : undefined;
    return <Glyph size={14} aria-hidden="true" style={accent ? { color: accent } : undefined} />;
  }
  if (icon.kind === "emoji") {
    if (mono) return <MonoEmoji key={icon.char} char={icon.char} />;
    return <span aria-hidden="true" className="text-sm leading-none">{icon.char}</span>;
  }
  if (mono) return <span aria-hidden="true" className="h-4 w-4" style={maskStyle(icon.url)} />;
  return <img src={icon.url} alt="" aria-hidden="true" width={16} height={16} draggable={false} />;
};

export const ExplorerRowIcon: React.FC<{ item: VisibleItem; open: boolean; pageId?: string }> = ({ item, open, pageId }) => {
  const { PageGlyph } = useExplorer().host;
  const { layers, variant, plainInk } = useFileIcons();
  const { kind, name } = item.row;
  const mono = variant === "mono" && !plainInk;
  if (kind === "dir") {
    const Chevron = open ? ChevronDown : ChevronRight;
    return (
      <>
        <Chevron aria-hidden="true" size={14} className={`${CHEVRON_SLOT} opacity-70`} />
        <span aria-hidden="true" className={GLYPH_BOX}>
          <FileIcon icon={resolveFileIcon(layers, name, true, open)} name={name} mono={mono} plainInk={plainInk} />
        </span>
      </>
    );
  }
  // The empty slot keeps files aligned with folder labels.
  return (
    <>
      <span className={CHEVRON_SLOT} aria-hidden="true" />
      <span aria-hidden="true" className={GLYPH_BOX}>
        {/* The item's own page icon is the first rung of FI-3, ahead of any pack. */}
        {kind === "page" && (pageId && PageGlyph ? <PageGlyph pageId={pageId} /> : <FileText size={14} aria-hidden="true" />)}
        {kind !== "page" && <FileIcon icon={resolveFileIcon(layers, name, false, false)} name={name} mono={mono} plainInk={plainInk} />}
      </span>
    </>
  );
};
