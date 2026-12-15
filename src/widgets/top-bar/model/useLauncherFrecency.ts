/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useLauncherFrecency.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// The launcher's frecency table (LC14) for the active user and workspace: read once per
// opening, so a keystroke never parses storage, and written on every chosen row.

import { useCallback, useMemo, useState } from "react";
import { useUserStore } from "@/features/auth";
import { readFrecency, recordPick } from "./launcher/frecency";
import { frecencyKeyOf } from "./launcher/rootRows";
import type { PaletteResult } from "./search";

const EMPTY: ReadonlyMap<string, number> = new Map();

export interface LauncherFrecency {
  table: ReadonlyMap<string, number>;
  record: (row: PaletteResult) => void;
}

export function useLauncherFrecency(open: boolean): LauncherFrecency {
  const userId = useUserStore((state) => state.activeUserId);
  const workspaceId = useUserStore((state) => state.activeWorkspace()?._id);
  // The clock only drops far-future (corrupt) entries, so the mount time is close enough.
  const [mountedAt] = useState(() => Date.now());
  const table = useMemo(
    () => (open && userId && workspaceId ? readFrecency(userId, workspaceId, mountedAt) : EMPTY),
    [open, userId, workspaceId, mountedAt],
  );
  const record = useCallback((row: PaletteResult) => {
    if (userId && workspaceId) recordPick(userId, workspaceId, frecencyKeyOf(row), Date.now());
  }, [userId, workspaceId]);
  return { table, record };
}
