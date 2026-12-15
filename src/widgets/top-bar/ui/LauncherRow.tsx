/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LauncherRow.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// One launcher row (icon, title, muted subtitle, right accessories), a sticky
// section header, and the footer naming what Enter does. Part of the lazy list chunk.

import React from "react";
import { AtSign, Calculator, CircleQuestionMark, CornerDownRight, FileText, Globe, Hash, Search, SlidersHorizontal, SquareChevronRight, type LucideIcon } from "lucide-react";
import { cx } from "@osionos/ui/shared/classNames";
import { isMacPlatform } from "@/features/ide/model/previewKeys";
import { acceleratorLabel } from "@/shared/lib/keyboard/acceleratorLabel";
import type { PaletteResult } from "../model/search";
import { WEB_NOTICE_ID } from "../model/launcher/webSuggestRows";

const isMac = typeof navigator !== "undefined" && isMacPlatform(navigator.userAgent);

export type LauncherRowData = PaletteResult & { section: string; emoji?: string };

const KIND_ICONS: Record<PaletteResult["kind"], LucideIcon> = {
  page: FileText,
  command: SquareChevronRight,
  setting: SlidersHorizontal,
  person: AtSign,
  message: Hash,
  mode: CircleQuestionMark,
  answer: Calculator,
  fallback: CornerDownRight,
  site: Globe,
  web: Search,
};

const KIND_LABELS: Record<PaletteResult["kind"], string> = {
  page: "Page",
  command: "Command",
  setting: "Setting",
  person: "Person",
  message: "Message",
  mode: "Mode",
  answer: "Copy",
  fallback: "Action",
  site: "Site",
  web: "Web",
};

export const SECTION_LABELS: Record<PaletteResult["kind"], string> = {
  page: "Pages",
  command: "Commands",
  setting: "Settings",
  person: "People",
  message: "Messages",
  mode: "Modes",
  answer: "Calculator",
  fallback: "Use this text",
  site: "Visited sites",
  web: "Web suggestions",
};

export const optionId = (row: PaletteResult) => `osio-topbar-option-${encodeURIComponent(row.id)}`;

/** What Enter does on the row, shown in the footer. */
export function primaryLabel(row: PaletteResult | undefined): string | null {
  if (!row) return null;
  if (row.refine !== undefined) return "Choose";
  if (row.kind === "answer") return "Copy";
  if (row.id === WEB_NOTICE_ID) return "Turn off";
  return row.kind === "command" || row.kind === "setting" || row.kind === "fallback" ? "Run" : "Open";
}

// px-4 = a row's mx-1.5 + px-2.5, so headers, hints and row icons share one 16px text column.
export const SectionHeader: React.FC<{ label: string }> = ({ label }) => (
  <li
    role="presentation"
    data-glass-item=""
    className="sticky top-0 z-[1] bg-[var(--osio-overlay-bg)] px-4 pb-1 pt-2 text-xs font-medium text-[var(--osio-fg-muted)]"
  >
    {label}
  </li>
);

interface LauncherRowProps {
  row: LauncherRowData;
  index: number;
  active: boolean;
  onHover: (index: number) => void;
  onChoose: (row: LauncherRowData) => void;
}

// The option itself is the click target: a button inside an option is a nested
// control assistive tech cannot reach (#224).
export const LauncherRow: React.FC<LauncherRowProps> = ({ row, index, active, onHover, onChoose }) => {
  const Icon = KIND_ICONS[row.kind];
  return (
    <li
      id={optionId(row)}
      role="option"
      aria-selected={active}
      onPointerEnter={() => onHover(index)}
      onClick={() => onChoose(row)}
      className={cx(
        "group mx-1.5 flex h-10 scroll-mt-8 cursor-pointer items-center gap-3 rounded-[var(--osio-radius-control)] px-2.5 text-sm text-[var(--osio-fg-default)]",
        active ? "bg-[var(--osio-menu-item-hover-bg)]" : "hover:bg-[var(--osio-menu-item-hover-bg)]",
      )}
    >
      <span aria-hidden className="flex size-5 shrink-0 items-center justify-center text-[var(--osio-fg-muted)]">
        {row.emoji ? <span className="text-base leading-none">{row.emoji}</span> : <Icon size={16} />}
      </span>
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="max-w-full shrink-0 truncate">{row.title}</span>
        {row.subtitle && (
          <span className="min-w-0 flex-1 truncate text-xs text-[var(--osio-fg-muted)] group-aria-selected:text-[var(--osio-fg-default)]">{row.subtitle}</span>
        )}
      </span>
      {row.accelerator && (
        <span className="shrink-0 font-mono text-xs text-[var(--osio-fg-muted)] group-aria-selected:text-[var(--osio-fg-default)]">{acceleratorLabel(row.accelerator, isMac)}</span>
      )}
      <span className="shrink-0 text-xs text-[var(--osio-fg-muted)] group-aria-selected:text-[var(--osio-fg-default)]">{KIND_LABELS[row.kind]}</span>
    </li>
  );
};

export const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="rounded-[var(--osio-radius-sm)] border border-[var(--osio-border-default)] px-1 font-mono text-2xs leading-4 text-[var(--osio-fg-muted)]">
    {children}
  </kbd>
);

const FOOTER_QUEUE = { "--glass-i": 8 } as React.CSSProperties;

/** The mode hint while a prefix has no term yet (PM11 amended: it lives here now), then Enter's action. */
export const LauncherFooter: React.FC<{ hint: string | null; primary: string | null }> = ({ hint, primary }) => (
  // A glass item last in the queue: in the library's popup it fades in after the rows, never before the glass.
  <div data-glass-item="" style={FOOTER_QUEUE} className="flex h-10 shrink-0 items-center gap-3 border-t border-[var(--osio-border-default)] px-3 text-xs text-[var(--osio-fg-muted)]">
    <span className="min-w-0 flex-1 truncate">{hint}</span>
    {primary && (
      <span className="flex shrink-0 items-center gap-1.5 text-[var(--osio-fg-default)]">
        {primary} <Kbd>↵</Kbd>
      </span>
    )}
    <span aria-hidden className="h-4 w-px bg-[var(--osio-border-default)]" />
    <span className="flex shrink-0 items-center gap-1.5">
      Actions <Kbd>{isMac ? "⌘K" : "Ctrl K"}</Kbd>
    </span>
  </div>
);
