/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useSiteVisits.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Visited sites while the launcher is open: one snapshot when it opens, an append per visit,
// nothing per keystroke (ADR 0114 LS14). The web build has no bridge and so no sites.

import { useEffect, useState } from "react";
import { desktopHistoryBridge } from "@/shared/lib/webTab/historyBridge";
import { createSiteHistory, type SiteVisit } from "./launcher/siteHistory";

const history = createSiteHistory(desktopHistoryBridge());
const NONE: SiteVisit[] = [];

export const hasBrowsingHistory = (): boolean => desktopHistoryBridge() !== null;

export function useSiteVisits(open: boolean): SiteVisit[] {
  const [visits, setVisits] = useState<SiteVisit[]>(NONE);
  useEffect(() => {
    if (!open) return undefined;
    let live = true;
    let close: (() => void) | undefined;
    history.open((next) => { if (live) setVisits(next); }).then(
      (stop) => { if (live) close = stop; else stop(); },
      () => console.warn("[launcher] browsing history not read; no sites this open"),
    );
    return () => {
      live = false;
      close?.();
      setVisits(NONE);
    };
  }, [open]);
  return visits;
}

/** Deletes main's file; the next open's snapshot is then empty (LS15). */
export function clearBrowsingHistory(): void {
  history.clear().catch(() => console.warn("[launcher] browsing history not cleared"));
}
