/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   botMention.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// "@bot" in the Quick AI text (H5, rulings HC43 and LC22). Only a name in the roster
// becomes an agent id; any other "@name" stays part of the question.

import { teamBots } from "../../../../shared/config/bots";
import { BRAND } from "../../../../shared/config/brand";

import type { LauncherView } from "./views";

export interface RosterBot { key: string; name: string; agentId: string | null }
export interface BotMention { text: string; agentId: string | null; botName: string }

const MENTION = /(^|\s)@([a-z0-9_-]+)(?=\s|$)/gi;

/** The question without the mention, and the bot it names; the roster's first bot by default. */
export function parseBotMention(query: string, roster: readonly RosterBot[]): BotMention {
  const fallback = roster[0];
  let chosen: RosterBot | undefined;
  const stripped = query.replace(MENTION, (whole, lead: string, word: string) => {
    const lower = word.toLowerCase();
    const bot = roster.find((candidate) => candidate.key === lower || candidate.name.toLowerCase() === lower);
    if (!bot || chosen) return whole;
    chosen = bot;
    return lead;
  });
  const bot = chosen ?? fallback;
  return { text: stripped.replace(/\s+/g, " ").trim(), agentId: bot?.agentId ?? null, botName: bot?.name ?? "" };
}

/** Who Quick AI can ask: the assistant (no agent: the server's default), then the team. */
export function launcherRoster(): RosterBot[] {
  return [
    { key: "binocle", name: BRAND.assistantName, agentId: null },
    ...teamBots().map(({ bot, agentId }) => ({ key: bot.key, name: bot.name, agentId })),
  ];
}

/** The Quick AI view for a typed query (HC34: built only on an explicit Tab); null when nothing is asked. */
export function quickAiFromQuery(query: string, roster: readonly RosterBot[], pageId: string | null): LauncherView | null {
  const mention = parseBotMention(query, roster);
  if (!mention.text) return null;
  return { kind: "quick-ai", prompt: mention.text, agentId: mention.agentId, botName: mention.botName, pageIds: pageId ? [pageId] : [] };
}
