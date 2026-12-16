/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appClusters.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Which shelf an app sits on, for every surface that lists apps (the marketplace panel, the Apps
// desktop). One pass, no sort: the catalogue's own order is kept inside each shelf.

import type { PageEntry } from "@/entities/page";

import { readAppMeta } from "./appMeta";
import { BUILT_IN_APP_IDENTIFIERS } from "./installedAppLauncher";
import { isListableApp } from "./launchPolicy";

export interface AppClusters {
  /** Private: the owner's own addresses (RL22). */
  mine: PageEntry[];
  drafts: PageEntry[];
  /** Public apps this account installed, and the ones that ship with osionos. */
  installed: PageEntry[];
  /** Public apps not installed yet. */
  recommended: PageEntry[];
}

export function clusterApps(apps: readonly PageEntry[], query: string, isInstalled: (identifier: string) => boolean): AppClusters {
  const wanted = query.trim().toLowerCase();
  const clusters: AppClusters = { mine: [], drafts: [], installed: [], recommended: [] };
  for (const app of apps) {
    const meta = readAppMeta(app);
    if (meta.published && !isListableApp(meta.identifier, meta.launchUrl)) continue;
    if (wanted && ![app.title, meta.company, meta.description].some((text) => text.toLowerCase().includes(wanted))) continue;
    if (meta.custom) clusters.mine.push(app);
    else if (!meta.published) clusters.drafts.push(app);
    else if (BUILT_IN_APP_IDENTIFIERS.has(meta.identifier) || isInstalled(meta.identifier)) clusters.installed.push(app);
    else clusters.recommended.push(app);
  }
  return clusters;
}

/** What stands in for an app that has no icon: its first letter or digit, and a tint that is
 *  always the same for the same title, so the eye finds an app where it was last time. */
export function appMonogram(title: string, tints: number): { letter: string; tint: number } {
  const letter = [...title.trim()].find((char) => /[\p{L}\p{N}]/u.test(char))?.toUpperCase() ?? "?";
  let hash = 0;
  for (const char of title) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return { letter, tint: hash % Math.max(1, tints) };
}

/** One row of the Apps desktop: a shelf's label, or one line of its tiles. */
export type DesktopRow<T> = { kind: "label"; label: string; count: number } | { kind: "tiles"; label: string; items: T[] };

/** How many tiles fit side by side; never fewer than one. */
export const tileColumns = (width: number, tileWidth: number): number => Math.max(1, Math.floor(width / tileWidth));

/** The shelves cut into rows of `columns` tiles, so the grid can draw only the rows on screen. */
export function desktopRows<T>(shelves: ReadonlyArray<{ label: string; items: readonly T[] }>, columns: number): DesktopRow<T>[] {
  const size = Math.max(1, Math.floor(columns));
  const rows: DesktopRow<T>[] = [];
  for (const { label, items } of shelves) {
    if (items.length === 0) continue;
    rows.push({ kind: "label", label, count: items.length });
    for (let at = 0; at < items.length; at += size) rows.push({ kind: "tiles", label, items: items.slice(at, at + size) });
  }
  return rows;
}
