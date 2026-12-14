/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   historyBridge.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The desktop's record of visited sites (ADR 0114 LS10–LS15). Main owns the file; the app gets
// one snapshot per launcher open and an append per visit, and never reads it per keystroke.
// The web build and remote profiles have no bridge, so they have no history at all.

/** One visited page: `url` is already stripped of query, fragment and userinfo by main. */
export interface SiteVisit {
  readonly url: string;
  /** Plain text, at most 200 characters, control and bidi characters removed by main. */
  readonly title: string;
  /** The frecency instant (ms), the same unit as the launcher's own frecency. */
  readonly frecency: number;
}

export interface SiteHistoryBridge {
  snapshot(): Promise<SiteVisit[]>;
  onVisit(listener: (visit: SiteVisit) => void): () => void;
  clear(): Promise<void>;
  /** Whose file main records into; null records nothing. False when main refused the id. */
  user(id: string | null): Promise<boolean>;
  /** Deletes a signed-out account's file (LS15). */
  forget(id: string): Promise<void>;
}

type HistoryScope = { osionosDesktop?: { browsingHistory?: SiteHistoryBridge } };

export function desktopHistoryBridge(scope: HistoryScope = globalThis as HistoryScope): SiteHistoryBridge | null {
  return scope.osionosDesktop?.browsingHistory ?? null;
}
