/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LauncherTrigger.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The top-bar field: a button that looks like the search input it opens. The
// launcher itself is the dialog (Launcher.tsx); this only shows the shortcut.

import React from "react";
import { Search } from "lucide-react";
import { isMacPlatform } from "@/features/ide/model/previewKeys";
import { usePalette } from "../model/usePalette";

const isMac = typeof navigator !== "undefined" && isMacPlatform(navigator.userAgent);

export const LauncherTrigger: React.FC = () => {
  const openSearch = usePalette((state) => state.openSearch);
  // The automation dispatcher steps aside for an element that declares the key in
  // aria-keyshortcuts, so the button answers its own shortcut.
  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>): void {
    if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openSearch();
    }
  }
  return (
    <button
      type="button"
      data-testid="launcher-trigger"
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+K Meta+K"
      onClick={() => openSearch()}
      onKeyDown={onKeyDown}
      className="flex h-7 w-full max-w-xl items-center gap-2 rounded-md border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] pl-2.5 pr-1.5 text-sm text-[var(--osio-fg-subtle)] hover:text-[var(--osio-fg-default)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-accent)]"
    >
      <Search size={14} aria-hidden className="shrink-0" />
      <span className="min-w-0 flex-1 truncate text-left">Search pages or run a command</span>
      <kbd className="shrink-0 rounded-[var(--osio-radius-sm)] border border-[var(--osio-border-default)] px-1.5 font-mono text-xs leading-5 text-[var(--osio-fg-muted)]">
        {isMac ? "⌘K" : "Ctrl K"}
      </kbd>
    </button>
  );
};
