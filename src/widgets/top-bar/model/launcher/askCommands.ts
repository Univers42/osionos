/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   askCommands.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// "Ask <bot>" launcher rows (L6, ruling LC22). The ids and names come from the bot roster,
// never from data, and the label is React text. Running a row selects the agent and focuses
// the composer, like the agent menu does: the user types and presses Send.

import { useAgentRequest } from "@/features/chat/model/agentRequest";
import { useChatStore } from "@/features/chat/model/useChatStore";
import { teamBots } from "@/shared/config/bots";
import { openAssistant } from "../agentMenu";
import type { PaletteCommand } from "../commands";

/** Shown while the server's agent list is not loaded yet, then only for an agent it offers. */
function isOffered(agentId: string): boolean {
  const agents = useChatStore.getState().agents;
  return agents.length === 0 || agents.some((agent) => agent.id === agentId);
}

export function askBotCommands(): PaletteCommand[] {
  return teamBots().map(({ bot, agentId }) => ({
    id: `ask.${bot.key}`,
    label: `Ask ${bot.name}`,
    group: "Ask",
    keywords: [bot.role],
    when: () => isOffered(agentId),
    run: () => {
      useAgentRequest.getState().request(agentId);
      openAssistant();
    },
  }));
}
