/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   QuickAiView.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Quick AI (H5): the launcher streams one bot's answer in place. Its own lazy chunk,
// never in the entry. The run was started by the key that opened this view
// (quickAiRun.ts); this only shows it. Cmd/Ctrl+J continues in the full assistant
// thread; Esc pops (LauncherBody).

import React, { useEffect, useMemo, useRef } from "react";
import { commandById } from "@/features/automations/model/commandRegistry";
import type { ChatMessage } from "@/features/chat/model/chatTypes";
import { openAiChat } from "@/features/chat/model/openAssistantWith";
import { useChatStore } from "@/features/chat/model/useChatStore";
import type { PaletteCommand } from "../model/commands";
import { parseLauncherChange } from "../model/launcher/launcherChange";
import type { LauncherView } from "../model/launcher/views";
import { LauncherChangeCard } from "./LauncherChangeCard";
import type { ViewDone } from "./LauncherViews";

type QuickAi = Extract<LauncherView, { kind: "quick-ai" }>;

const isKnownCommand = (id: string): boolean => Object.hasOwn(commandById, id);

/** The newest assistant message of the conversation (the lib targets ES2022: no findLast). */
function lastAnswer(messages: readonly ChatMessage[], conversationId: string): ChatMessage | undefined {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.conversationId === conversationId && message.role === "assistant") return message;
  }
  return undefined;
}

const STATUS: Record<string, string> = { streaming: "Answering…", done: "Done", error: "The answer failed" };

export const QuickAiView: React.FC<{ view: QuickAi; commands: readonly PaletteCommand[]; onDone: ViewDone }> = ({ view, commands, onDone }) => {
  const conversationId = view.conversationId ?? null;
  const answer = useChatStore((state) => (conversationId ? lastAnswer(state.messages, conversationId) : undefined));
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => boxRef.current?.focus(), []);
  const done = answer?.status === "done" ? answer.content : "";
  const proposal = useMemo(() => (done ? parseLauncherChange(done, { targets: commands, isKnownCommand }) : null), [done, commands]);
  function onKeyDown(event: React.KeyboardEvent): void {
    if (event.key.toLowerCase() !== "j" || !(event.metaKey || event.ctrlKey) || !conversationId) return;
    event.preventDefault();
    openAiChat(conversationId);
    onDone(true);
  }
  const status = answer?.status ?? "streaming";
  return (
    <div ref={boxRef} tabIndex={-1} onKeyDown={onKeyDown} data-testid="quick-ai" className="flex min-h-0 flex-col gap-3 overflow-auto p-5 focus-visible:outline-none">
      <p className="text-xs text-[var(--osio-fg-muted)]">{view.prompt}</p>
      <div aria-live="polite" data-testid="quick-ai-answer" className="whitespace-pre-wrap text-sm text-[var(--osio-fg-default)]">{answer?.content ?? ""}</div>
      {proposal && <LauncherChangeCard change={proposal.change} notices={proposal.notices} />}
      <p className="flex justify-between text-xs text-[var(--osio-fg-muted)]">
        <span data-testid="quick-ai-status">{STATUS[status] ?? STATUS.streaming}</span>
        <span><kbd>⌘J</kbd> continue in chat · <kbd>Esc</kbd> back</span>
      </p>
    </div>
  );
};
