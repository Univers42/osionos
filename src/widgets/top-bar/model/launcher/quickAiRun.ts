/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   quickAiRun.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Starts a Quick AI run (H5). Called from the Tab or Enter handler that opens the
// view, so the POST happens only on that explicit key (ruling HC34, amending
// PM16/LC20/LC22) and never from a render or an effect. It sends no mode: the
// server applies manual mode for a run without one (ruling HC35).
// HC34′ (ADR 0114 LS43): "a run POSTs only on an explicit key; a guess is not a run and
// follows LS32–LS45" — the inline AI guess lives in useAiGuess and never reaches this file.

import { useChatStore } from "@/features/chat/model/useChatStore";
import type { LauncherView } from "./views";

type QuickAi = Extract<LauncherView, { kind: "quick-ai" }>;

/** The view bound to its new conversation; a view that already has one is returned as is. */
export function startQuickAi(view: QuickAi): QuickAi {
  if (view.conversationId) return view;
  const chat = useChatStore.getState();
  const { id } = chat.createConversation(null, { title: view.prompt.slice(0, 60) });
  const context = view.pageIds.length > 0 ? { pageIds: [...view.pageIds] } : undefined;
  void chat.send(id, view.prompt, { ...(view.agentId ? { agentId: view.agentId } : {}), context });
  return { ...view, conversationId: id };
}
