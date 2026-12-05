import React, { useState } from "react";

import type { AgentSummary } from "@/features/ai/model/aiAgents";
import { botForAgent, botRunMood } from "@/shared/config/bots";
import { BotPortrait } from "@/shared/ui/bots/BotPortrait";
import { AssistantAvatar } from "@/shared/ui/mascot/AssistantAvatar";
import type { BinocleMood } from "@/shared/ui/mascot/BinocleMascot";
import { agentInitials, agentTint } from "../model/brainHome";

interface Props {
  /** None: the general assistant, drawn as the mascot. */
  agent: AgentSummary | null;
  size?: number;
  /** The run's state as the binocle's mood; "thinking" means the reply is streaming. A robot works while it streams and hops once when it ends. */
  mood?: BinocleMood;
}

/** Who answers: the binocle for the general assistant, its robot portrait for a built-in agent, a tinted monogram for a custom one. */
export const AgentAvatar: React.FC<Props> = ({ agent, size = 28, mood = "curious" }) => {
  const box = { width: size, height: size };
  const working = mood === "thinking";
  // Remembers that this avatar saw the stream end, so "done" plays for the reply that
  // just finished and never for an old reply mounted when a thread opens.
  const [run, setRun] = useState({ working, finished: false });
  if (run.working !== working) setRun({ working, finished: run.working && !working });
  if (!agent) return <AssistantAvatar size={size} mood={mood} />;
  const bot = botForAgent(agent.id);
  if (bot) return <BotPortrait bot={bot} size={size} mood={botRunMood({ working, finished: run.finished })} />;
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
