/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LauncherBody.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's input and, below it, the lazily loaded list. Shared by the
// desktop overlay and the phone Search tab (inline, no overlay). The input is
// eager so a key typed in the frame ⌘K opens the bar is never lost (LC2); the
// list registers its key handler here once its chunk has loaded; list keys (Tab, Enter,
// arrows) pressed before that are held and replayed in order (launcherKeyBuffer). A pushed view
// (L4) covers the list; this owns the stack's keys: Esc pops before it closes,
// Backspace pops from an empty input (LC6, LC18).

import React, { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { AtSign, ChevronLeft, CircleQuestionMark, Hash, Search, SlidersHorizontal, Sparkles, SquareChevronRight, type LucideIcon } from "lucide-react";
import { cx } from "@osionos/ui/shared/classNames";
import type { PaletteCommand } from "../model/commands";
import { isUnifiedSearchEnabled } from "@/shared/config/featureFlags";
import { forgetFocus } from "../model/focusReturn";
import { isFormView, shouldPopOnBackspace, viewTitle } from "../model/launcher/views";
import { createKeyBuffer, type LauncherKeyHandler } from "../model/launcherKeyBuffer";
import { routeInputKey } from "../model/launcher/completionKeys";
import { isModChord } from "../model/launcherNav";
import { paletteModeLabel, parsePaletteQuery, type PaletteMode } from "../model/paletteModes";
import { launcherExpanded, usePalette } from "../model/usePalette";
import { useLauncherFrecency } from "../model/useLauncherFrecency";
import { useSiteVisits } from "../model/useSiteVisits";
import { useInlineCompletion } from "../model/useInlineCompletion";
import { useCompletionSources } from "../model/useCompletionSources";
import { useWebSuggestions } from "../model/useWebSuggestions";
import { useAiGuess } from "../model/useAiGuess";
import { firstGray } from "../model/launcher/completion";
import { localCompletion } from "../model/launcher/completionIndex";
import { CompletionOverlay } from "./CompletionOverlay";
import { LAUNCHER_PLACEHOLDER, LauncherShortcut } from "./LauncherTrigger";
import type { SettingsTable } from "../model/usePaletteResults";
import type { ViewDone } from "./LauncherViews";

const loadResults = () => import("./LauncherResults");
const LauncherResults = React.lazy(() => loadResults().then((module) => ({ default: module.LauncherResults })));
const loadViews = () => import("./LauncherViews");
const LauncherViews = React.lazy(() => loadViews().then((module) => ({ default: module.LauncherViews })));
const prefetch = () => { void loadResults(); void loadViews(); };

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
      const timer = window.setTimeout(prefetch, 2000);
      return () => window.clearTimeout(timer);
    }
    const handle = window.requestIdleCallback(prefetch, { timeout: 4000 });
    return () => window.cancelIdleCallback(handle);
  }, []);
}

type InputRef = React.RefObject<HTMLInputElement | null>;
type Palette = ReturnType<typeof usePalette.getState>;

function useLauncherKeys(inputRef: InputRef, focusSeq: number, showList: boolean) {
  const keyHandler = useRef<LauncherKeyHandler | null>(null);
  const earlyKeys = useRef(createKeyBuffer());
  // An Enter waiting for the lazy chunk must not run against a new query after a clear.
  useLayoutEffect(() => {
    if (!showList) return undefined;
    const keys = earlyKeys.current;
    return () => keys.clear();
  }, [showList]);
  const registerKeys = useCallback((handler: LauncherKeyHandler | null) => {
    keyHandler.current = handler;
    if (handler && earlyKeys.current.size() > 0) earlyKeys.current.drain(keyHandler, inputRef);
  }, [inputRef]);

  // Layout effect: the focus lands before the browser paints the open, and before
  // the next key event is dispatched. The caret goes to the end, never a selection:
  // after ⌘⇧P the next key types after '>' instead of replacing it.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (focusSeq === 0 || !input) return;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }, [focusSeq, inputRef]);

  // Runs after the input's and the views' own handlers: the action panel's Esc
  // (default prevented) wins, then a view pops, and only then the Modal closes.
  function onStackKeys(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (event.defaultPrevented || event.nativeEvent.isComposing || usePalette.getState().views.length === 0) return;
    const input = inputRef.current;
    const popsOnBackspace = event.key === "Backspace" && event.target === input && input !== null && shouldPopOnBackspace(input);
    if (event.key !== "Escape" && !popsOnBackspace) return;
    event.preventDefault();
    usePalette.getState().popView();
  }
  return { keyHandler, earlyKeys, registerKeys, onStackKeys };
}

function useLauncherSuggestions(commands: PaletteCommand[], { open, query, views, setQuery }: Palette) {
  const frecency = useLauncherFrecency(open);
  const visits = useSiteVisits(open);
  const { mode } = parsePaletteQuery(query, { messages: isUnifiedSearchEnabled() });
  const top = views.at(-1)?.view;
  const form = top && isFormView(top) ? top : undefined;
  const sources = useCompletionSources(commands, frecency.table, visits);
  const web = useWebSuggestions({ open, query, mode, formOpen: form !== undefined, sources });
  // LS7 order: the AI is asked only when neither local nor web gray text would be drawn.
  const earlierGray = useMemo(
    () => (sources !== null && localCompletion(sources, query) !== null) || firstGray(query, web.candidates) !== "",
    [sources, query, web.candidates],
  );
  const ai = useAiGuess({ open, query, mode, formOpen: form !== undefined, earlierGray });
  const later = useMemo(() => [...web.candidates, ...ai.candidates], [web.candidates, ai.candidates]);
  const completion = useInlineCompletion({ open, query, setQuery, mode, sources, later });
  return { mode, top, form, frecency, visits, web, ai, completion };
}

interface LauncherFieldProps {
  inputRef: InputRef;
  touch: boolean;
  showList: boolean;
  palette: Palette;
  suggestions: ReturnType<typeof useLauncherSuggestions>;
  keys: ReturnType<typeof useLauncherKeys>;
}

function inputHandlers({ inputRef, touch, showList, palette, suggestions, keys }: LauncherFieldProps) {
  const { views, openCommand, setOpen } = palette;
  const { ai, completion, form } = suggestions;
  const { keyHandler, earlyKeys } = keys;
  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") ai.abort();
    // ⌘K while open toggles the action panel (L3) and must never re-open the bar: that resets the query (F3).
    if (isModChord(event, "k", false)) { event.preventDefault(); keyHandler.current?.(event); return; }
    if (isModChord(event, "p", true)) { event.preventDefault(); openCommand(); return; }
    // Gray text takes Tab/→/Esc first, so neither the list nor the early-key buffer (which
    // holds keys until the list chunk mounts) can send them to Quick AI (LS3).
    routeInputKey(event, {
      completion,
      handler: keyHandler,
      buffer: earlyKeys.current,
      holdsListKeys: showList && !form,
      escape: touch && views.length === 0 ? () => { setOpen(false); inputRef.current?.blur(); } : undefined,
    });
  }
  function onBlur(event: React.FocusEvent<HTMLInputElement>): void {
    ai.abort();
    const state = usePalette.getState();
    // A form hides the input, and the action panel takes focus inside the same dialog.
    if (!state.open || state.views.some((frame) => isFormView(frame.view))) return;
    if (touch) setOpen(false);
    else if (!event.currentTarget.closest('[role="dialog"]')?.contains(event.relatedTarget)) state.close();
  }
  return { onKeyDown, onBlur };
}

function LauncherInput(props: LauncherFieldProps) {
  const { inputRef, touch, palette, suggestions } = props;
  const { query, setQuery, setOpen } = palette;
  const { mode, completion } = suggestions;
  const named = mode !== "search";
  const box = cx(touch ? "h-11 rounded-md border pl-10 text-base" : "h-8 pl-10 text-sm font-medium", named ? "pr-28" : "pr-4");
  return (
    <>
      <input
        name="search-pages-or-run"
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={false}
        aria-autocomplete={completion.sourceOn ? "both" : "list"}
        aria-label={touch ? LAUNCHER_PLACEHOLDER : "Search"}
        aria-labelledby={touch ? undefined : "osio-launcher-label"}
        aria-keyshortcuts={touch ? undefined : "Control+K Meta+K"}
        aria-describedby={named ? "osio-topbar-mode" : undefined}
        placeholder={touch ? "Search, or type ? for modes" : LAUNCHER_PLACEHOLDER}
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onFocus={touch ? () => setOpen(true) : undefined}
        {...inputHandlers(props)}
        {...completion.inputProps}
        className={cx(
          box, "w-full text-[var(--osio-fg-default)] focus-visible:outline-none",
          touch ? "border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] placeholder:text-[var(--osio-fg-subtle)]"
            : "bg-transparent placeholder:text-[var(--osio-fg-muted)]",
          touch && "focus-visible:ring-2 focus-visible:ring-[var(--osio-accent)]",
        )}
      />
      <CompletionOverlay inputRef={inputRef} query={query} gray={completion.gray} boxClassName={box} />
    </>
  );
}

function LauncherField(props: LauncherFieldProps) {
  const { touch, showList, palette: { open, announcement }, suggestions: { mode, completion, form } } = props;
  const Icon = MODE_ICONS[mode];
  const named = mode !== "search";
  const label = paletteModeLabel(mode);
  const searchInk = touch ? "text-[var(--osio-fg-subtle)]" : "text-[var(--osio-fg-muted)] opacity-70";
  return (
    <>
      <div hidden={form !== undefined} data-launcher-input="" className={cx("relative flex items-center", !touch && "border-b border-[var(--osio-border-default)]")}>
        <Icon
          size={touch ? 16 : 15}
          aria-hidden
          className={cx("pointer-events-none absolute left-4 shrink-0", named ? "text-[var(--osio-accent-text)]" : searchInk)}
        />
        <LauncherInput {...props} />
        {!touch && !showList && <LauncherShortcut />}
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
      {/* Reads the gray text once typing pauses (LS5); the overlay itself is aria-hidden. */}
      <span className="sr-only" aria-live="polite">{open ? completion.live : ""}</span>
      {/* Speaks each push and pop of a view (LC18). */}
      <span className="sr-only" aria-live="polite">{open ? announcement : ""}</span>
    </>
  );
}

export const LauncherBody: React.FC<LauncherBodyProps> = ({ commands, settings, inputRef: givenRef, touch = false }) => {
  const palette = usePalette();
  const { open, focusSeq, views, setQuery, setOpen, close, popView } = palette;
  const ownRef = useRef<HTMLInputElement>(null);
  const inputRef = givenRef ?? ownRef;
  const showList = touch ? open : launcherExpanded(palette);
  const keys = useLauncherKeys(inputRef, focusSeq, showList);
  const suggestions = useLauncherSuggestions(commands, palette);
  const { mode, top, form, frecency, visits, web } = suggestions;
  usePrefetchResults();

  const closeLauncher: ViewDone = (moved) => {
    if (moved) forgetFocus();
    setQuery("");
    if (touch) setOpen(false);
    else close();
  };
  return (
    <div data-palette-mode={mode} onKeyDown={keys.onStackKeys} className={cx("flex min-h-0 flex-col", touch && "w-full")}>
      <LauncherField inputRef={inputRef} touch={touch} showList={showList} palette={palette} keys={keys} suggestions={suggestions} />
      {showList && (
        <div key={views.length} data-launcher-list className={cx("flex min-h-0 flex-col", top && "osio-launcher-view-in")}>
          {top && (
            <div className="flex items-center gap-1 border-b border-[var(--osio-border-default)] px-2 py-1.5 text-sm text-[var(--osio-fg-muted)]">
              <button type="button" aria-label="Back" onMouseDown={(event) => event.preventDefault()} onClick={() => popView()} className="rounded-md p-1 hover:bg-[var(--osio-bg-hover)]">
                <ChevronLeft size={16} aria-hidden />
              </button>
              <span className="truncate">{viewTitle(top)}</span>
            </div>
          )}
          <Suspense fallback={null}>
            {form
              ? <LauncherViews view={form} commands={commands} onDone={closeLauncher} />
              : <LauncherResults commands={commands} settings={settings} inputRef={inputRef} registerKeys={keys.registerKeys} touch={touch} frecency={frecency} visits={visits} web={web} />}
          </Suspense>
        </div>
      )}
    </div>
  );
};
