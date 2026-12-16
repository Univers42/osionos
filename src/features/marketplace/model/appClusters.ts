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
