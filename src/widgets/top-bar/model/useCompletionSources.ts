/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useCompletionSources.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// One set of local sources per render for both the gray text (LS1) and the web gate's "nothing
// local answers this" check (LS22), so the two never disagree about what is local.

import { useMemo } from "react";
import { useUserStore } from "@/features/auth";
import type { SiteVisit } from "@/shared/lib/webTab/historyBridge";
import { usePageStore } from "@/store/usePageStore";
import type { PaletteCommand } from "./commands";
import type { CompletionSources } from "./launcher/completionIndex";

export function useCompletionSources(commands: readonly PaletteCommand[], frecency: ReadonlyMap<string, number>, visits: readonly SiteVisit[]): CompletionSources | null {
  const pages = usePageStore((state) => state.pages);
  const workspaceId = useUserStore((state) => state.activeWorkspace()?._id);
  return useMemo(
    () => (workspaceId ? { pages, workspaceId, commands, visits, frecency } : null),
    [pages, workspaceId, commands, visits, frecency],
  );
}
