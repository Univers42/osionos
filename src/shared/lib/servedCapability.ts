/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   servedCapability.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// One answer of GET /api/capabilities, held where code that cannot wait reads it: a registry
// asks synchronously, views subscribe. Off until the bridge answers true; an answer it cannot
// give (`null`) keeps it off, so a dark bridge or an older one shows nothing.

import { useEffect, useSyncExternalStore } from "react";

import { bridgeServes, type BridgeCapability } from "@/shared/api/bridgeCapabilities";

export interface ServedCapability {
  isServed: () => boolean;
  set: (value: boolean) => void;
  subscribe: (listener: () => void) => () => void;
  /** Ask the bridge; the reader caches per session, so calling this on each open is cheap. */
  refresh: () => Promise<boolean>;
  /** Re-render when the answer changes; asks the bridge once on mount. */
  useServed: () => boolean;
}

export function createServedCapability(name: BridgeCapability): ServedCapability {
  let served = false;
  const listeners = new Set<() => void>();
  const isServed = (): boolean => served;
  const set = (value: boolean): void => {
    if (served === value) return;
    served = value;
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const refresh = async (): Promise<boolean> => {
    set((await bridgeServes(name)) === true);
    return served;
  };
  const useServed = (): boolean => {
    useEffect(() => {
      void refresh();
    }, []);
    return useSyncExternalStore(subscribe, isServed, () => false);
  };
  return { isServed, set, subscribe, refresh, useServed };
}
