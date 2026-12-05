import React from "react";

import type { AgentSummary } from "@/features/ai/model/aiAgents";
import { botForAgent } from "@/shared/config/bots";
import { BotPortrait } from "@/shared/ui/bots/BotPortrait";
import { AssistantAvatar } from "@/shared/ui/mascot/AssistantAvatar";
import type { BinocleMood } from "@/shared/ui/mascot/BinocleMascot";
import { agentInitials, agentTint } from "../model/brainHome";

interface Props {
  /** None: the general assistant, drawn as the mascot. */
  agent: AgentSummary | null;
  size?: number;
  /** The general assistant's mood; an agent's avatar shows its initials whatever the run does. */
  mood?: BinocleMood;
}

/** Who answers: the binocle for the general assistant, its robot portrait for a built-in agent, a tinted monogram for a custom one. */
export const AgentAvatar: React.FC<Props> = ({ agent, size = 28, mood = "curious" }) => {
  const box = { width: size, height: size };
  if (!agent) return <AssistantAvatar size={size} mood={mood} />;
  const bot = botForAgent(agent.id);
  if (bot) return <BotPortrait bot={bot} size={size} />;
  return (
    <span
      aria-hidden="true"
      style={{ ...box, ...agentTint(agent.id), fontSize: Math.max(9, Math.round(size * 0.38)) }}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold leading-none"
    >
      {agentInitials(agent.name)}
    </span>
  );
};
