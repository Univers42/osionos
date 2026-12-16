/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LauncherResults.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's list: rows grouped in sections, Suggestions on an empty query,
// keyboard navigation, the footer and its action panel (L3). Its own lazy chunk (LC1): LauncherBody
// renders the input before this has loaded, and this registers the keys it handles.

import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { cx } from "@osionos/ui/shared/classNames";
import { useUserStore } from "@/features/auth";
import { isUnifiedSearchEnabled } from "@/shared/config/featureFlags";
import { useFavoritesStore } from "@/store/favorites/favoritesStore";
import { usePageStore } from "@/store/usePageStore";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import { pageEntryToTab } from "@/widgets/workspace-grid/model/pageToTab";
import type { PaletteCommand } from "../model/commands";
import { capturedSelection, forgetFocus } from "../model/focusReturn";
import { actionsOf, withPageActions } from "../model/launcher/actions";
import { launcherRoster, quickAiFromQuery } from "../model/launcher/botMention";
import { startQuickAi } from "../model/launcher/quickAiRun";
import type { LauncherView } from "../model/launcher/views";
import { remembersPick, topFrecent } from "../model/launcher/rootRows";
import { pickSuggestions } from "../model/launcherSuggestions";
import { isModChord, nextActiveIndex, sectionsOf } from "../model/launcherNav";
import { LAUNCHER_PAGE_ACTIONS } from "../model/launcherPageActions";
import { parsePaletteQuery } from "../model/paletteModes";
import { commandRankIndex } from "../model/rootSearch";
import type { LauncherFrecency } from "../model/useLauncherFrecency";
import { siteRanking } from "../model/launcher/siteHistory";
import type { SiteVisit } from "@/shared/lib/webTab/historyBridge";
import { openWebTab } from "@/widgets/workspace-grid/model/webTabActions";
import { usePalette } from "../model/usePalette";
import type { LauncherKey, LauncherKeyHandler } from "../model/launcherKeyBuffer";
import { usePaletteResults, type SettingsTable } from "../model/usePaletteResults";
import type { WebSuggestions } from "../model/useWebSuggestions";
import { WEB_NOTICE_ID } from "../model/launcher/webSuggestRows";
import { LauncherActionPanel } from "./LauncherActionPanel";
import { LauncherFooter, LauncherRow, SECTION_LABELS, SectionHeader, optionId, primaryLabel, type LauncherRowData } from "./LauncherRow";

export type { LauncherKeyHandler };

const LISTBOX_ID = "osio-topbar-results";

// Tab asks Quick AI (H5, HC34 — amends PM16/LC20/LC22) from these modes; the '@' of people
// mode is kept, so "@architect …" picks the bot. Shift+Tab and Tab on an empty query keep
// the section jumps.
const QUICK_AI_TEXT: Partial<Record<string, (query: string) => string>> = {
  search: (query) => query,
  people: (query) => query,
  ask: (query) => query.slice(1),
};

// The input's live value, not this render's `query`: a paste followed at once by Tab
// reaches this handler before React re-renders, and the stale query asked nothing.
function liveQuickAiText(value: string): string | undefined {
  const { mode } = parsePaletteQuery(value, { messages: isUnifiedSearchEnabled() });
  return QUICK_AI_TEXT[mode]?.(value);
}

interface LauncherResultsProps {
  commands: PaletteCommand[];
  settings: SettingsTable;
  inputRef: React.RefObject<HTMLInputElement | null>;
  /** Hands the input the keys this list handles; null when it unmounts. */
  registerKeys: (handler: LauncherKeyHandler | null) => void;
  touch: boolean;
  /** Owned by the body, which also feeds the inline completion from the same table. */
  frecency: LauncherFrecency;
  /** Sites main recorded, read once per open (LS14). */
  visits: readonly SiteVisit[];
  /** Web suggestion rows and the notice, drawn after the results (LS24, LS26). */
  web: WebSuggestions;
}

/** A page icon shown as-is when it is an emoji; an uploaded image URL falls back to the kind icon. */
const emojiOf = (icon: string | undefined) => (icon && icon.length <= 8 && !/[/:.]/.test(icon) ? icon : undefined);

/** Favourites, recent pages, then the most frecent commands (LC7), for the empty query. */
function useSuggestionRows(enabled: boolean, commands: PaletteCommand[], frecency: ReadonlyMap<string, number>): LauncherRowData[] {
  const favouriteIds = useFavoritesStore((state) => state.pageIds);
  const recents = usePageStore((state) => state.recents);
  return useMemo(() => {
    const workspaceId = useUserStore.getState().activeWorkspace()?._id;
    if (!enabled || !workspaceId) return [];
    const { pageById } = usePageStore.getState();
    const frequent = topFrecent(commandRankIndex(commands), frecency).map((row) => ({ ...row, section: "Frequent" }));
    const pages = pickSuggestions({ favouriteIds, recents, workspaceId, pageById }).map((suggestion) => ({
      id: suggestion.id,
      title: suggestion.title,
      kind: "page" as const,
      section: suggestion.section,
      emoji: emojiOf(suggestion.icon),
      run: () => {
        const page = usePageStore.getState().pageById(suggestion.id);
        if (page) useWorkspaceLayout.getState().openTab(pageEntryToTab(page));
      },
    }));
    return [...pages, ...frequent];
  }, [enabled, favouriteIds, recents, commands, frecency]);
}

/** Mirrors the list state onto the input, which React renders before this chunk exists. */
function useComboboxAttributes(inputRef: LauncherResultsProps["inputRef"], activeId: string | undefined): void {
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.setAttribute("aria-expanded", "true");
    input.setAttribute("aria-controls", LISTBOX_ID);
    if (activeId) input.setAttribute("aria-activedescendant", activeId);
    else input.removeAttribute("aria-activedescendant");
    return () => {
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-controls");
      input.removeAttribute("aria-activedescendant");
    };
  }, [inputRef, activeId]);
}

export const LauncherResults: React.FC<LauncherResultsProps> = ({ commands, settings, inputRef, registerKeys, touch, frecency, visits, web }) => {
  const { open, query, setQuery, close, setOpen, pushView } = usePalette();
  const ranking = useMemo(() => {
    const sites = siteRanking(visits, openWebTab, frecency.table);
    return { frecency: sites.frecency, sites: sites.index };
  }, [visits, frecency.table]);
  const view = usePaletteResults(open, query, commands, settings, ranking);
  const suggesting = view.mode === "search" && query.trim().length === 0;
  const suggestions = useSuggestionRows(suggesting, commands, frecency.table);
  // Subscribed, so a favourite toggled elsewhere relabels the page's action.
  const favouriteIds = useFavoritesStore((state) => state.pageIds);
  const rows: LauncherRowData[] = useMemo(() => {
    const listed = suggesting ? suggestions : [...view.results, ...web.rows].map((result) => ({ ...result, section: SECTION_LABELS[result.kind] }));
    return withPageActions(listed, { ...LAUNCHER_PAGE_ACTIONS, isFavourite: (pageId) => favouriteIds.includes(pageId) });
  }, [suggesting, suggestions, view.results, web.rows, favouriteIds]);
  const { noticeShown } = web;
  const noticeDrawn = rows.some((row) => row.id === WEB_NOTICE_ID);
  // Caveat: "drawn" means committed to the list, so a notice scrolled out of view still counts as
  // seen; the list is short and the notice is its last section, so it is in view unless scrolled.
  useEffect(() => { if (noticeDrawn) noticeShown(); }, [noticeDrawn, noticeShown]);
  const sections = useMemo(() => sectionsOf(rows.map((row) => row.section)), [rows]);
  // The active row belongs to the query it was picked under: a new query starts at the top.
  const [picked, setPicked] = useState({ query, index: 0 });
  const active = picked.query === query ? Math.min(picked.index, rows.length - 1) : rows.length > 0 ? 0 : -1;
  const setActive = (index: number) => setPicked({ query, index });
  const activeRow = active >= 0 ? rows[active] : undefined;
  // The row the action panel was opened on, kept as it was so a late search reply cannot pull it away.
  const [panelRow, setPanelRow] = useState<LauncherRowData | null>(null);
  useComboboxAttributes(inputRef, activeRow ? optionId(activeRow) : undefined);

  useLayoutEffect(() => {
    if (!activeRow) return;
    document.getElementById(optionId(activeRow))?.scrollIntoView({ block: "nearest" });
  }, [activeRow]);

  function choose(row: LauncherRowData | undefined): void {
    if (!row) return;
    // A refine row narrows the bar as a pushed list view: Esc gives back the query it left (L4, PM10).
    if (row.refine !== undefined) { pushView({ kind: "list", title: row.title }, row.refine); return; }
    if (row.view) { openView(row.view); return; }
    finish(row, (row.actions?.[0] ?? row).run);
  }

  function openView(view: LauncherView): void {
    setPanelRow(null);
    pushView(view.kind === "quick-ai" ? startQuickAi(view) : view);
  }

  /** Runs one of the row's actions, then closes like any chosen row. */
  function finish(row: LauncherRowData, run: () => void): void {
    setPanelRow(null);
    if (remembersPick(row.kind)) frecency.record(row);
    // A row may keep the caret (savedFocusRestorer) while it runs; after it, the row owns
    // focus (a page opens its editor), so the pre-open element must not take it back.
    run();
    forgetFocus();
    setQuery("");
    if (touch) { setOpen(false); inputRef.current?.blur(); }
    else close();
  }

  function closePanel(): void {
    setPanelRow(null);
    inputRef.current?.focus();
  }

  function onKey(event: LauncherKey): void {
    if (isModChord(event, "k", false)) {
      event.preventDefault();
      if (!touch && activeRow && actionsOf(activeRow, primaryLabel(activeRow) ?? "Open").length > 0) setPanelRow(activeRow);
      return;
    }
    const quickAiText = event.key === "Tab" && !event.shiftKey ? liveQuickAiText(event.currentTarget.value) : undefined;
    const quickAi = quickAiText ? quickAiFromQuery(quickAiText, launcherRoster(), capturedSelection()?.pageId ?? null) : null;
    if (quickAi) {
      event.preventDefault();
      openView(quickAi);
      return;
    }
    const next = nextActiveIndex({ key: event.key, shift: event.shiftKey }, active, sections);
    if (next !== null) {
      event.preventDefault();
      if (next >= 0) setActive(next);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(activeRow);
    }
  }

  // Re-registered after every render so the handler reads this render's rows and active index.
  useLayoutEffect(() => {
    registerKeys(onKey);
    return () => registerKeys(null);
  });

  return (
    // One list for the kit (data-glass-list): the rows and the footer stay where they end and the
    // expanding glass uncovers them (data-glass-still, P12), so nothing slides over the input row.
    // Include the footer in the desktop height limit so long lists leave the backdrop reachable.
    <div data-glass-list="" data-glass-still="" className={cx("flex min-h-0 flex-col", touch ? "flex-1" : "max-h-[60vh]")}>
      <ul
        id={LISTBOX_ID}
        role="listbox"
        aria-label="Results"
        // Keeps the caret in the input when a row is clicked, so a row that narrows the bar can be typed after.
        onMouseDown={(event) => event.preventDefault()}
        className={cx("overflow-y-auto overscroll-contain py-1.5", touch && "min-h-0 flex-1", panelRow && "min-h-60")}
      >
        {touch && view.hint && <li role="presentation" className="px-4 pb-1 pt-2 text-xs text-[var(--osio-fg-muted)]">{view.hint}</li>}
        {rows.length === 0 && (
          <li role="presentation" className="px-4 py-3 text-sm text-[var(--osio-fg-subtle)]">
            {suggesting ? "Pages you open or favourite show here." : view.status}
          </li>
        )}
        {sections.map((section) => (
          <React.Fragment key={`${section.label}-${section.start}`}>
            <SectionHeader label={section.label} />
            {rows.slice(section.start, section.end).map((row, offset) => (
              <LauncherRow
                key={row.id}
                row={row}
                index={section.start + offset}
                active={section.start + offset === active}
                onHover={setActive}
                onChoose={choose}
              />
            ))}
          </React.Fragment>
        ))}
      </ul>
      {!touch && (
        <div className="relative">
          <LauncherFooter hint={view.hint} primary={primaryLabel(activeRow)} />
          {panelRow && (
            <LauncherActionPanel
              title={panelRow.title}
              actions={actionsOf(panelRow, primaryLabel(panelRow) ?? "Open")}
              onRun={(run) => finish(panelRow, run)}
              onView={openView}
              onClose={closePanel}
            />
          )}
        </div>
      )}
    </div>
  );
};
