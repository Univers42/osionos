/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   search.ts                                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { PageEntry } from "@/entities/page";
import { useUserStore } from "@/features/auth";
import { api, getActivePageJwt } from "@/shared/api/client";
import { searchMessages } from "@/shared/chat/searchApi";
import { genId } from "@/widgets/workspace-grid/model/layoutTree";
import { pageEntryToTab } from "@/widgets/workspace-grid/model/pageToTab";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import type { PaletteCommand } from "./commands";
import type { LauncherActions } from "./launcher/actions";
import type { LauncherView } from "./launcher/views";

export interface PaletteResult {
  id: string;
  title: string;
  subtitle?: string;
  accelerator?: string;
  kind: "page" | "command" | "person" | "message" | "setting" | "mode" | "answer" | "fallback" | "site" | "web";
  /** Set on a row that narrows the bar instead of acting: choosing it replaces the query with this text. */
  refine?: string;
  /** Set on a row that opens a view in the bar (L4): choosing it pushes this view instead of running. */
  view?: LauncherView;
  /** The action panel's entries (LC17); the first is what Enter runs. */
  actions?: LauncherActions;
  run: () => void;
}

/**
 * Server-side page search via the bridge — searches ALL pages in the workspace
 * (incl. deeply nested children + content), not just the client-loaded subset.
 */
export async function searchPagesRemote(query: string, limit = 12): Promise<PaletteResult[]> {
  const trimmed = query.trim();
  const workspaceId = useUserStore.getState().activeWorkspace()?._id;
  if (!workspaceId || !trimmed) return [];
  const params = new URLSearchParams({ workspaceId, q: trimmed, limit: String(limit) });
  const entries = await api.get<Array<PageEntry & { snippet?: string }>>(`/api/pages/search?${params.toString()}`, getActivePageJwt() ?? undefined);
  return (entries ?? []).map((entry) => ({
    id: entry._id,
    title: entry.title || "Untitled",
    subtitle: entry.snippet,
    kind: "page" as const,
    run: () => useWorkspaceLayout.getState().openTab(pageEntryToTab(entry)),
  }));
}

/**
 * Chat-message search for the unified palette (bridge FTS, membership-scoped via
 * bridge-chat-search.mjs). A hit opens its channel tab. The caller gates this on
 * isUnifiedSearchEnabled(); no token / not a member simply yields no rows.
 */
export async function searchMessagesPalette(query: string, limit = 6): Promise<PaletteResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const hits = await searchMessages(trimmed, undefined, limit);
  const fallbackWorkspace = useUserStore.getState().activeWorkspace()?._id ?? "";
  return hits.map((hit) => ({
    id: `message:${hit.messageId}`,
    title: hit.snippet || "Message",
    subtitle: `#${hit.channelName} · ${hit.authorName}`,
    kind: "message" as const,
    run: () => useWorkspaceLayout.getState().openTab({
      tabId: genId("tab"),
      pageId: hit.channelId,
      workspaceId: hit.workspaceId ?? fallbackWorkspace,
      kind: "channel",
      title: hit.channelName,
      icon: "icon:hash",
    }),
  }));
}

/**
 * Drop page rows whose id the predicate marks as archived.
 * Non-page rows (commands, people, messages) pass through unchanged.
 * O(n) where n = rows.length.
 */
export function withoutArchived(
  rows: PaletteResult[],
  archived: (id: string) => boolean,
): PaletteResult[] {
  return rows.filter((row) => row.kind !== "page" || !archived(row.id));
}

/** The row of one command, in every mode that lists commands. */
export function commandRow(command: PaletteCommand): PaletteResult {
  return {
    id: command.id,
    title: command.label,
    subtitle: command.group,
    accelerator: command.accelerator,
    kind: "command",
    ...(command.view && { view: command.view }),
    run: command.run,
  };
}

/** "<alias> <text>" (H5): the command run with the text, or the view built from it. */
export function invocationRow(command: PaletteCommand, args: string): PaletteResult {
  const view = command.viewWith?.(args);
  return {
    id: `invoke.${command.id}`,
    title: `${command.label}: ${args}`,
    subtitle: command.group,
    kind: "command",
    ...(view && { view }),
    run: () => command.runWith?.(args),
  };
}

/** Filter the flattened command registry for '>' command mode. A label match
 *  outranks a keyword match — a keyword is a hint, the label is the name — and
 *  a command matching both is listed once, in the label group.
 *  Caveat: the row cap is applied AFTER the ranking, so a label match always
 *  survives it while a keyword match can be cut off. */
export function matchCommands(query: string, commands: PaletteCommand[], limit = 12): PaletteResult[] {
  const trimmed = query.trim().toLowerCase();
  const byLabel: PaletteCommand[] = [];
  const byKeyword: PaletteCommand[] = [];
  for (const command of commands) {
    // An empty query includes every label, so the whole list stays in order.
    if (command.label.toLowerCase().includes(trimmed)) byLabel.push(command);
    else if (command.keywords?.some((keyword) => keyword.toLowerCase().includes(trimmed))) byKeyword.push(command);
  }
  return [...byLabel, ...byKeyword].slice(0, limit).map(commandRow);
}
