/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appsDatabaseState.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The apps database's rows, fed by the Apps desktop: the desktop owns the reads (its app list,
// the workspace's approved apps, what is installed) and shows them here; this file only keeps
// what is shown now and answers "which app is this row" when a card is opened.
// Health is read from the device's own store and never asked for (ruling apps-os AO129).

import { useAppHealthStore } from "@/features/marketplace/model/appHealth";
import type { SystemApp } from "@/features/marketplace/model/systemApps";
import { createReadOnlyLiveAdapter } from "@/widgets/database-view/model/readOnlyLiveAdapter";

import { appsState, rowProgramId, type AppShelfRows } from "./appsDatabaseModel";
import { appOpening, programOpening, type AppOpening } from "./openApp";

export interface ShownApps {
  shelves: readonly AppShelfRows[];
  /** The programs of this computer the desktop lists now; none outside the desktop app. */
  programs: readonly SystemApp[];
}

let shown: ShownApps = { shelves: [], programs: [] };
const listeners = new Set<() => void>();

/** The desktop's lists changed: the database follows on the next frame. */
export function showApps(next: ShownApps): void {
  if (next.shelves === shown.shelves && next.programs === shown.programs) return;
  shown = next;
  for (const changed of listeners) changed();
}

/** What opening a row does, decided from what the desktop lists now and never from the row.
 *  null for an id that is nothing's. Read once per click, so a scan of the lists is enough. */
export function rowOpening(rowId: string): AppOpening | null {
  const programId = rowProgramId(rowId);
  if (programId !== null) {
    const program = shown.programs.find((candidate) => candidate.id === programId);
    return program ? programOpening(program) : null;
  }
  for (const { shelf, apps } of shown.shelves) {
    const app = apps.find((candidate) => candidate._id === rowId);
    if (app) return appOpening(app, shelf);
  }
  return null;
}

export const appsDatabaseAdapter = createReadOnlyLiveAdapter({
  state: () => appsState(shown.shelves, useAppHealthStore.getState().byApp, shown.programs),
  watch: (changed) => {
    listeners.add(changed);
    const offHealth = useAppHealthStore.subscribe((state, previous) => {
      if (state.byApp !== previous.byApp) changed();
    });
    return () => {
      listeners.delete(changed);
      offHealth();
    };
  },
});
