/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ExplorerRowIcon.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { ChevronDown, ChevronRight, FileCode2, FileText, Folder, FolderOpen } from "lucide-react";

import { useExplorer } from "./explorerContext";
import type { VisibleItem } from "../model/explorerRows";
import { languageForFileName } from "../model/ideLanguages";

// A language's brand colour pulled toward the theme's ink: the brand alone vanished on one theme or
// the other (C's grey and Markdown's navy on dark, JavaScript's yellow on light).
const glyphInk = (accent: string): string => `color-mix(in oklab, ${accent} 55%, var(--osio-fg-default))`;

// Same icon box as SidebarNavItem so a file row and a page row line up.
const GLYPH_BOX = "flex h-[22px] w-[22px] shrink-0 items-center justify-center opacity-70";
// Tucks the chevron slot toward its icon: the row's gap-2 is wider than a tree wants.
const CHEVRON_SLOT = "-mr-1 w-3.5 shrink-0";

export const ExplorerRowIcon: React.FC<{ item: VisibleItem; open: boolean; pageId?: string }> = ({ item, open, pageId }) => {
  const { PageGlyph } = useExplorer().host;
  const { kind, name } = item.row;
  if (kind === "dir") {
    const Chevron = open ? ChevronDown : ChevronRight;
    const FolderIcon = open ? FolderOpen : Folder;
    return (
      <>
        <Chevron size={14} className={`${CHEVRON_SLOT} opacity-70`} />
        <span className={GLYPH_BOX}><FolderIcon size={14} /></span>
      </>
    );
  }
  // The empty slot keeps files aligned with folder labels.
  return (
    <>
      <span className={CHEVRON_SLOT} aria-hidden="true" />
      <span className={GLYPH_BOX}>
        {kind !== "page" && <FileCode2 size={14} style={{ color: glyphInk(languageForFileName(name).accent) }} />}
        {kind === "page" && (pageId && PageGlyph ? <PageGlyph pageId={pageId} /> : <FileText size={14} />)}
      </span>
    </>
  );
};
