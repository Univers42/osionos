/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   aiCommandRows.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// AI Commands (H5, ruling HC36): each bot "command" file is a launcher row. Its alias is
// the slug, "<slug> <text>" fills `$ARGUMENTS`, and `{selection}` is the editor text
// selected when the launcher opened, quoted as data. The page it sits in goes along as
// context, so the AI service taints it by provenance. The row opens Quick AI.

import { useBotFilesStore } from "@/features/ai/model/botFilesStore";
import type { BotFile } from "@/features/ai/api/botFilesClient";
import { getCurrentPageAccessContext } from "@/shared/lib/auth/pageAccess";

import type { PaletteCommand } from "../commands";
import { capturedSelection } from "../focusReturn";
import { aiCommandPrompt } from "./aiPrompt";
import { launcherRoster } from "./botMention";
import type { LauncherView } from "./views";

const FIRST_LOAD_WAIT_MS = 1500;

// Caveat: the first open after sign-in waits at most FIRST_LOAD_WAIT_MS for the file
// list; a slower AI service shows no AI Commands until the launcher opens again.
function loadedFiles(userId: string): Promise<readonly BotFile[]> {
  const store = useBotFilesStore;
  store.getState().ensure(userId);
  if (store.getState().files.length > 0) return Promise.resolve(store.getState().files);
  return new Promise((resolve) => {
    const timer = setTimeout(() => finish(store.getState().files), FIRST_LOAD_WAIT_MS);
    const stop = store.subscribe((state) => { if (state.files.length > 0) finish(state.files); });
    function finish(files: readonly BotFile[]): void {
      clearTimeout(timer);
      stop();
      resolve(files);
    }
  });
}

function quickAiView(file: BotFile, args: string): LauncherView {
  const roster = launcherRoster();
  const bot = roster.find((candidate) => candidate.agentId !== null && candidate.agentId === file.agentId) ?? roster[0];
  const selection = capturedSelection();
  return {
    kind: "quick-ai",
    prompt: aiCommandPrompt(file.body, args, selection?.text ?? null),
    agentId: bot.agentId,
    botName: bot.name,
    pageIds: selection?.pageId ? [selection.pageId] : [],
  };
}

export async function aiCommandRows(): Promise<PaletteCommand[]> {
  const userId = getCurrentPageAccessContext()?.userId;
  if (!userId) return [];
  const files = (await loadedFiles(userId)).filter((file) => file.kind === "command");
  return files.map((file) => ({
    id: `ai-command.${file.slug}`,
    label: file.name || file.slug,
    group: "AI Commands",
    keywords: [file.slug, file.description].filter(Boolean),
    aliases: [file.slug.toLowerCase()],
    view: quickAiView(file, ""),
    viewWith: (args) => quickAiView(file, args),
    run: () => undefined,
  }));
}
