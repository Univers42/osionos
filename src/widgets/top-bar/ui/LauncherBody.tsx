/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LauncherBody.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's input and, below it, the lazily loaded list. Shared by the
// desktop overlay and the phone Search tab (inline, no overlay). The input is
// eager so a key typed in the frame ⌘K opens the bar is never lost (LC2); the
// list registers its key handler here once its chunk has loaded.

import React, { Suspense, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { AtSign, CircleQuestionMark, Hash, Search, SlidersHorizontal, Sparkles, SquareChevronRight, type LucideIcon } from "lucide-react";
import { cx } from "@osionos/ui/shared/classNames";
import type { PaletteCommand } from "../model/commands";
import { isUnifiedSearchEnabled } from "@/shared/config/featureFlags";
import { paletteModeLabel, parsePaletteQuery, type PaletteMode } from "../model/paletteModes";
import { usePalette } from "../model/usePalette";
import type { SettingsTable } from "../model/usePaletteResults";
import type { LauncherKeyHandler } from "./LauncherResults";

const loadResults = () => import("./LauncherResults");
const LauncherResults = React.lazy(() => loadResults().then((module) => ({ default: module.LauncherResults })));

const MODE_ICONS: Record<PaletteMode, LucideIcon> = {
  search: Search,
  command: SquareChevronRight,
  setting: SlidersHorizontal,
  ask: Sparkles,
  people: AtSign,
  messages: Hash,
  help: CircleQuestionMark,
};

interface LauncherBodyProps {
  commands: PaletteCommand[];
  settings: SettingsTable;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  /** Phone: a 44px input in the page flow; the list shows while the input has focus. */
  touch?: boolean;
}

/** Fetches the list chunk when the browser is idle after sign-in, so the first ⌘K rarely waits. */
function usePrefetchResults(): void {
  useEffect(() => {
    if (typeof window.requestIdleCallback !== "function") {
      const timer = window.setTimeout(() => void loadResults(), 2000);
      return () => window.clearTimeout(timer);
    }
    const handle = window.requestIdleCallback(() => void loadResults(), { timeout: 4000 });
    return () => window.cancelIdleCallback(handle);
  }, []);
}

function isModChord(event: React.KeyboardEvent, key: string, shift: boolean): boolean {
  return (event.metaKey || event.ctrlKey) && !event.altKey && event.shiftKey === shift && event.key.toLowerCase() === key;
}

export const LauncherBody: React.FC<LauncherBodyProps> = ({ commands, settings, inputRef: givenRef, touch = false }) => {
  const { open, query, focusSeq, setQuery, setOpen, openCommand } = usePalette();
  const ownRef = useRef<HTMLInputElement>(null);
  const inputRef = givenRef ?? ownRef;
  const keyHandler = useRef<LauncherKeyHandler | null>(null);
  const registerKeys = useCallback((handler: LauncherKeyHandler | null) => { keyHandler.current = handler; }, []);
  usePrefetchResults();

  // Layout effect: the focus lands before the browser paints the open, and before
  // the next key event is dispatched. The caret goes to the end, never a selection:
  // after ⌘⇧P the next key types after '>' instead of replacing it.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (focusSeq === 0 || !input) return;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }, [focusSeq, inputRef]);

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.nativeEvent.isComposing) return;
    // ⌘K while open is the action panel (L3); until then it is held so it does not re-open.
    if (isModChord(event, "k", false)) { event.preventDefault(); return; }
    if (isModChord(event, "p", true)) { event.preventDefault(); openCommand(); return; }
    if (touch && event.key === "Escape") { setOpen(false); inputRef.current?.blur(); return; }
    keyHandler.current?.(event);
  }

  const { mode } = parsePaletteQuery(query, { messages: isUnifiedSearchEnabled() });
  const Icon = MODE_ICONS[mode];
  const named = mode !== "search";
  const label = paletteModeLabel(mode);
  const showList = open || !touch;

  return (
    <div data-palette-mode={mode} className={cx("flex min-h-0 flex-col", touch && "w-full")}>
      <div className={cx("relative flex items-center", !touch && "border-b border-[var(--osio-border-default)]")}>
        <Icon
          size={touch ? 16 : 20}
          aria-hidden
          className={cx("pointer-events-none absolute left-4 shrink-0", named ? "text-[var(--osio-accent-text)]" : "text-[var(--osio-fg-subtle)]")}
        />
        <input
          name="search-pages-or-run"
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={false}
          aria-autocomplete="list"
          aria-label="Search pages or run a command"
          aria-describedby={named ? "osio-topbar-mode" : undefined}
          placeholder="Search, or type ? for modes"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={touch ? () => setOpen(true) : undefined}
          onBlur={touch ? () => setOpen(false) : undefined}
          onKeyDown={onKeyDown}
          className={cx(
            touch
              ? "h-11 rounded-md border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] pl-10 text-base"
              : "h-14 bg-transparent pl-12 text-lg",
            "w-full text-[var(--osio-fg-default)] placeholder:text-[var(--osio-fg-subtle)] focus-visible:outline-none",
            touch && "focus-visible:ring-2 focus-visible:ring-[var(--osio-accent)]",
            named ? "pr-28" : "pr-4",
          )}
        />
        {named && (
          <span
            id="osio-topbar-mode"
            className="pointer-events-none absolute right-3 rounded-[var(--osio-radius-sm)] border border-[var(--osio-border-default)] px-1.5 text-xs leading-5 text-[var(--osio-fg-default)]"
          >
            {label}
          </span>
        )}
        {/* Speaks a mode change only: empty while searching, and emptied when the bar closes. */}
        <span className="sr-only" aria-live="polite">{open && named ? `${label} mode` : ""}</span>
      </div>
      {showList && (
        <Suspense fallback={null}>
          <LauncherResults commands={commands} settings={settings} inputRef={inputRef} registerKeys={registerKeys} touch={touch} />
        </Suspense>
      )}
    </div>
  );
};
