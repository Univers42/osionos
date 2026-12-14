/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   historyOwner.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Main keeps one history file per user and records nothing until told whose it is (ADR 0114
// LS12), so the app names the signed-in user at start and on every switch, and asks main to
// delete an account's file the moment its session leaves the store (LS15 sign-out).

import type { SiteHistoryBridge } from "@/shared/lib/webTab/historyBridge";

export interface HistoryOwner {
  readonly activeUserId: string;
  readonly sessions: Readonly<Record<string, unknown>>;
}

export interface HistoryOwnerSource {
  getState(): HistoryOwner;
  subscribe(listener: (next: HistoryOwner, prev: HistoryOwner) => void): () => void;
}

const warn = (what: string) => () => console.warn(`[launcher] browsing history: ${what}`);

function name(bridge: SiteHistoryBridge, activeUserId: string): void {
  bridge.user(activeUserId || null).then(
    (taken) => { if (!taken) warn("main refused the user id; nothing is recorded")(); },
    warn("user not set; nothing is recorded"),
  );
}

export function followHistoryOwner(bridge: SiteHistoryBridge | null, source: HistoryOwnerSource): () => void {
  if (!bridge) return () => undefined;
  name(bridge, source.getState().activeUserId);
  return source.subscribe((next, prev) => {
    if (next.activeUserId !== prev.activeUserId) name(bridge, next.activeUserId);
    if (next.sessions === prev.sessions) return;
    for (const id of Object.keys(prev.sessions)) {
      if (!(id in next.sessions)) bridge.forget(id).catch(warn("a signed-out account's file was not deleted"));
    }
  });
}
