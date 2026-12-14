/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   siteHistory.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Visited sites as launcher rows and gray-text candidates (ADR 0114 LS11, LS14, LS15). A site is
// always shown by its host and path: a page title is chosen by the site, so it is never what the
// row or the gray text claims to be, only a secondary line.

import type { SiteHistoryBridge, SiteVisit } from "@/shared/lib/webTab/historyBridge";
import type { PaletteResult } from "../search.ts";
import type { PrefixEntry } from "./prefixIndex.ts";

export type { SiteHistoryBridge, SiteVisit };

export function siteText(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  return parsed.pathname === "/" ? parsed.host : parsed.host + parsed.pathname;
}

export function siteRows(visits: readonly SiteVisit[], open: (url: string) => void): PaletteResult[] {
  return visits.flatMap((visit) => {
    const text = siteText(visit.url);
    if (!text) return [];
    return [{ id: visit.url, kind: "site" as const, title: text, subtitle: visit.title || undefined, run: () => open(visit.url) }];
  });
}

// Caveat: only a leading "www." gets the shorter alias; other mirrors (m., amp.) complete only
// from their full host, so typing "wikipedia" misses a visit stored as "en.wikipedia.org".
export function siteEntries(visits: readonly SiteVisit[]): PrefixEntry[] {
  return visits.flatMap((visit) => {
    const text = siteText(visit.url);
    if (!text) return [];
    const key = `action:${visit.url}`;
    const entry = { text, key, frecency: visit.frecency };
    return text.startsWith("www.") ? [entry, { ...entry, text: text.slice(4) }] : [entry];
  });
}

export function withVisit(visits: readonly SiteVisit[], visit: SiteVisit): SiteVisit[] {
  return [...visits.filter((known) => known.url !== visit.url), visit];
}

export interface SiteHistory {
  /** Reads one snapshot, then hands every append to `listener` until the returned close runs. */
  open(listener: (visits: SiteVisit[]) => void): Promise<() => void>;
  clear(): Promise<void>;
}

export function createSiteHistory(bridge: SiteHistoryBridge | null): SiteHistory {
  return {
    async open(listener) {
      if (!bridge) {
        listener([]);
        return () => undefined;
      }
      let visits = await bridge.snapshot();
      listener(visits);
      return bridge.onVisit((visit) => {
        visits = withVisit(visits, visit);
        listener(visits);
      });
    },
    clear: async () => {
      await bridge?.clear();
    },
  };
}
