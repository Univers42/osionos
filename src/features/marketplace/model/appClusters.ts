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

/** What the shelves and a search need of one app. `shelf` is null for a public app this page
 *  cannot open; "public" still has to be split by what the account installed, which changes. */
interface ShelfCard {
  shelf: "mine" | "drafts" | "public" | null;
  identifier: string;
  /** Title, company and description in lower case; a search is looked for in each on its own. */
  texts: readonly string[];
}

// One reading per row object: a keystroke in a search then costs three substring tests per app
// instead of a full read of its record (10 000 apps: 113 ms before, tests/bench/apps-desktop.bench.ts).
// Caveat: keyed on the row object, so a row changed in place keeps its old shelf and text. The
// catalogue is only ever replaced by a reload (useMarketplaceApps), which hands over new objects.
const cards = new WeakMap<PageEntry, ShelfCard>();

function shelfCard(app: PageEntry): ShelfCard {
  const known = cards.get(app);
  if (known) return known;
  const meta = readAppMeta(app);
  const listed = !meta.published || isListableApp(meta.identifier, meta.launchUrl);
  const card: ShelfCard = {
    shelf: !listed ? null : meta.custom ? "mine" : meta.published ? "public" : "drafts",
    identifier: meta.identifier,
    texts: [app.title, meta.company, meta.description].map((text) => text.toLowerCase()),
  };
  cards.set(app, card);
  return card;
}

export function clusterApps(apps: readonly PageEntry[], query: string, isInstalled: (identifier: string) => boolean): AppClusters {
  const wanted = query.trim().toLowerCase();
  const clusters: AppClusters = { mine: [], drafts: [], installed: [], recommended: [] };
  for (const app of apps) {
    const { shelf, identifier, texts } = shelfCard(app);
    if (shelf === null || (wanted && !texts.some((text) => text.includes(wanted)))) continue;
    if (shelf !== "public") clusters[shelf].push(app);
    else if (BUILT_IN_APP_IDENTIFIERS.has(identifier) || isInstalled(identifier)) clusters.installed.push(app);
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
