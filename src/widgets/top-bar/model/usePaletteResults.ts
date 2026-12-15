/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   usePaletteResults.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/11/27 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/11/27 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The rows the top bar shows for its query. The mode decides what may reach
// the network: a plain search asks for pages, people and messages; '@' only
// people; '#' only messages; every other mode stays local, so a question typed
// after '/' never leaves the browser until the assistant sends it.

import { useEffect, useMemo, useState } from "react";
import { useUserStore } from "@/features/auth";
import { openAssistantWith } from "@/features/chat/model/openAssistantWith";
import { isUnifiedSearchEnabled } from "@/shared/config/featureFlags";
import { usePageStore } from "@/store/usePageStore";
import { openWebTab } from "@/widgets/workspace-grid/model/webTabActions";
import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import { openAssistant } from "./agentMenu";
import { withAddressRow } from "./launcher/addressRow";
import { withFallbacks, type FallbackActions } from "./launcher/fallbacks";
import { aliasInvocation } from "./launcher/launcherPrefs";
import { WEB_SEARCH_ACTIONS } from "./launcher/webSearchActions";
import { createPage } from "./menus/newPageAction";
import type { PaletteCommand } from "./commands";
import { askRows, helpRows, paletteModeHint, parsePaletteQuery, type PaletteMode, type PaletteScope } from "./paletteModes";
import type { RankIndex } from "./launcher/rank";
import type { RowItem } from "./launcher/rootRows";
import { rootSearchRows } from "./rootSearch";
import { invocationRow, matchCommands, searchMessagesPalette, searchPagesRemote, withoutArchived, type PaletteResult } from "./search";
import { searchPeoplePalette } from "./searchPeople";
import { matchSettings, type InlineSetting } from "./settingRows";

/** The ':' table, or why it is not here yet. */
export type SettingsTable = InlineSetting[] | "loading" | "failed";

interface Fetched {
  query: string;
  rows: PaletteResult[];
}

const NONE: Fetched = { query: "", rows: [] };
const DEBOUNCE_MS = 180;
const ASK_ACTIONS = { open: openAssistant, ask: (text: string) => openAssistantWith({ text }) };

function copyAnswer(text: string): void {
  const toast = useToastStore.getState().push;
  const copied = navigator.clipboard?.writeText(text) ?? Promise.reject(new Error("no clipboard"));
  copied.then(
    () => toast({ kind: "success", title: `Copied ${text}` }),
    () => toast({ kind: "error", title: "Could not copy the result. Allow clipboard access and try again." }),
  );
}

const FALLBACK_ACTIONS: FallbackActions = { ...ASK_ACTIONS, createPage: (title) => createPage(title), copy: copyAnswer, web: WEB_SEARCH_ACTIONS };

const NOTHING_FOUND: Record<PaletteMode, string> = {
  search: "No pages found",
  command: "No commands found",
  setting: "No settings match",
  ask: "",
  help: "Nothing matches",
  people: "No people found",
  messages: "No messages found",
};

export interface PaletteView {
  mode: PaletteMode;
  results: PaletteResult[];
  /** Shown above the rows while nothing is typed after the prefix. */
  hint: string | null;
  /** Shown instead of rows when there are none. */
  status: string;
}

/** Remote page rows minus the pages archived since they were fetched. */
function useLivePages(rows: PaletteResult[]): PaletteResult[] {
  const workspaceId = useUserStore.getState().activeWorkspace()?._id;
  // archivePage bumps the revision, which re-runs the filter below.
  const revision = usePageStore((state) => (workspaceId ? state.pageRevisions[workspaceId] ?? 0 : 0));
  return useMemo(() => {
    void revision;
    return withoutArchived(rows, (id) => usePageStore.getState().pageById(id)?.archivedAt != null);
  }, [rows, revision]);
}

/** The network rows for `query`, fetched only in the modes allowed to reach the network. */
function useRemoteRows(open: boolean, query: string, mode: PaletteMode, term: string) {
  const [pages, setPages] = useState<Fetched>(NONE);
  const [people, setPeople] = useState<Fetched>(NONE);
  const [messages, setMessages] = useState<Fetched>(NONE);
  useEffect(() => {
    if (!open || !term.trim()) return;
    const timer = setTimeout(() => {
      // A failed fetch settles as no rows: left pending, it would hold the bar in
      // "waiting" and keep the calculator answer off the Enter default forever.
      const keep = (set: (value: Fetched) => void, fetch: Promise<PaletteResult[]>) =>
        fetch.then((rows) => set({ query, rows }), () => set({ query, rows: [] }));
      if (mode === "search") void keep(setPages, searchPagesRemote(term));
      if (mode === "search" || mode === "people") void keep(setPeople, searchPeoplePalette(term));
      if (mode === "messages" || (mode === "search" && isUnifiedSearchEnabled())) {
        void keep(setMessages, searchMessagesPalette(term));
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [open, query, mode, term]);
  return { pages, people, messages };
}

interface ModeRows {
  rows: PaletteResult[];
  /** A network answer for this query is still on its way. */
  waiting?: boolean;
  status?: string;
}

interface ModeInput {
  term: string;
  commands: PaletteCommand[];
  settings: SettingsTable;
  scope: PaletteScope;
  /** This query's network rows; null until they arrive. */
  pages: PaletteResult[] | null;
  people: PaletteResult[] | null;
  messages: PaletteResult[] | null;
  ranking?: LocalRanking;
}

/** What orders root search on this device: frecency (`kind:id` → f) and the visited sites. */
export interface LocalRanking {
  frecency: ReadonlyMap<string, number>;
  sites?: RankIndex<RowItem>;
}

function settingRows(term: string, settings: SettingsTable): ModeRows {
  if (settings === "loading") return { rows: [], status: "Loading settings…" };
  if (settings === "failed") return { rows: [], status: "Settings could not load. Reload the page to try again." };
  return { rows: matchSettings(term, settings) };
}

function modeRows(mode: PaletteMode, input: ModeInput): ModeRows {
  const { term, commands, scope } = input;
  switch (mode) {
    case "search": {
      const rows = rootSearchRows({
        term, commands,
        settings: Array.isArray(input.settings) ? input.settings : null,
        pages: input.pages ?? [], people: input.people ?? [], messages: input.messages ?? [],
        frecency: input.ranking?.frecency,
        sites: input.ranking?.sites,
      });
      const pagesSettled = input.pages !== null;
      const invoked = aliasInvocation(term, commands);
      const ranked = withAddressRow(term, invoked ? [invocationRow(invoked.command, invoked.args), ...rows] : rows, openWebTab, { pagesSettled, commands });
      return { rows: withFallbacks({ term, rows: ranked, pagesSettled, scope, actions: FALLBACK_ACTIONS }), waiting: !pagesSettled };
    }
    case "command": return { rows: matchCommands(term, commands) };
    case "setting": return settingRows(term, input.settings);
    case "ask": return { rows: askRows(term, ASK_ACTIONS) };
    case "help": return { rows: helpRows(term, commands, scope) };
    case "people": return { rows: input.people ?? [], waiting: input.people === null };
    case "messages": return { rows: input.messages ?? [], waiting: input.messages === null };
  }
}

/** What the bar lists for `query`: the mode it selects, its rows, and the text shown when there are none.
 *  `ranking` orders root search; the prefix modes keep their own filters. */
export function usePaletteResults(
  open: boolean, query: string, commands: PaletteCommand[], settings: SettingsTable, ranking?: LocalRanking,
): PaletteView {
  const scope = { messages: isUnifiedSearchEnabled() };
  const { mode, term } = parsePaletteQuery(query, scope);
  const remote = useRemoteRows(open, query, mode, term);
  const arrived = (fetched: Fetched) => (fetched.query === query ? fetched.rows : null);
  const livePages = useLivePages(remote.pages.rows);
  const { rows, waiting, status } = modeRows(mode, {
    term, commands, settings, scope, ranking,
    pages: remote.pages.query === query ? livePages : null,
    people: arrived(remote.people),
    messages: arrived(remote.messages),
  });
  const typed = term.trim().length > 0;
  return {
    mode,
    results: rows,
    hint: typed || mode === "search" ? null : paletteModeHint(mode),
    status: status ?? (waiting && typed ? "Searching…" : NOTHING_FOUND[mode]),
  };
}
