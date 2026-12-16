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

// The field keeps its glass while the dialog supplies the caret and then the results.
// The pill is the liquid-glass library's GlassSelect trigger ("Choose a speed"): round, quiet,
// and, with Refracting asked, a body of the library's glass through the same slot a Button
// takes (glass kit 4, K4-1a). Its label stays at 4.5:1 or more on every theme (G4-10).

import React from "react";
import { Search } from "lucide-react";
import { GlassBodySlot } from "@osionos/ui/atoms/glassBodySlot";
import { isMacPlatform } from "@/features/ide/model/previewKeys";
import { usePalette } from "../model/usePalette";

const isMac = typeof navigator !== "undefined" && isMacPlatform(navigator.userAgent);

export const LAUNCHER_PLACEHOLDER = "Search pages or run a command";

export const LauncherShortcut = () => (
  <kbd className="shrink-0 rounded-full bg-[var(--osio-bg-subtle)] px-2 font-sans text-2xs font-medium leading-5 text-[var(--osio-fg-muted)]">
    {isMac ? "⌘K" : "Ctrl K"}
  </kbd>
);

export const LauncherTrigger: React.FC = () => {
  const open = usePalette((state) => state.open);
  const openSearch = usePalette((state) => state.openSearch);
  const renderGlassBody = React.useContext(GlassBodySlot);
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
      data-glass-host={renderGlassBody ? "" : undefined}
      inert={open}
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+K Meta+K"
      // LC5 needs the editor's caret before the browser moves focus to the button.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => openSearch()}
      onKeyDown={onKeyDown}
      className="relative flex h-8 w-full max-w-xl items-center gap-2.5 rounded-full border border-[var(--osio-border-soft)] bg-[var(--osio-bg-surface)] pl-3.5 pr-1.5 text-sm font-medium text-[var(--osio-fg-muted)] shadow-[var(--osio-e1)] transition-colors hover:text-[var(--osio-fg-default)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-accent)] focus-visible:ring-offset-1"
    >
      {renderGlassBody ? renderGlassBody({ material: "tinted" }) : null}
      <Search size={15} aria-hidden className="shrink-0 opacity-70" />
      <span id="osio-launcher-label" className="min-w-0 flex-1 truncate text-left">{LAUNCHER_PLACEHOLDER}</span>
      <LauncherShortcut />
    </button>
  );
};
