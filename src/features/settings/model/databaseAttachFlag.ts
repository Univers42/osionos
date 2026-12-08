/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   databaseAttachFlag.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Whether Settings → Databases exists (H6, ADR 0089 RM23): the bridge says so through
// GET /api/capabilities `h6Attach`, which mirrors OSIONOS_H6_ATTACH. Off until the
// bridge answers true — an unknown answer (`null`) keeps it off, so a dark bridge or
// an older one shows nothing.
//
// The registry reads it synchronously (sections.ts), the nav and view subscribe.

import { useEffect, useSyncExternalStore } from "react";

import { bridgeServes } from "@/shared/api/bridgeCapabilities";

let served = false;
const listeners = new Set<() => void>();

export const isH6AttachServed = (): boolean => served;

export function setH6AttachServed(value: boolean): void {
  if (served === value) return;
  served = value;
  for (const listener of listeners) listener();
}

export function subscribeH6Attach(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Ask the bridge; the reader caches per session, so calling this on each open is cheap. */
export async function refreshH6Attach(): Promise<boolean> {
  setH6AttachServed((await bridgeServes("h6Attach")) === true);
  return served;
}

/** Re-render when the answer changes; asks the bridge once on mount. */
export function useH6AttachServed(): boolean {
  useEffect(() => {
    void refreshH6Attach();
  }, []);
  return useSyncExternalStore(subscribeH6Attach, isH6AttachServed, () => false);
}
