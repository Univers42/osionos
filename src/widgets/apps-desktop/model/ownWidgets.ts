/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ownWidgets.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The owner's own apps that have a widget, with how each is drawn. One list for the Apps
// desktop and for a page's app widget block, so "which apps may show a widget" is ruled once
// (ruling apps-os AO97): an app someone else published or owns is never in it.

import type { PageEntry } from "@/entities/page";
import { clusterApps } from "@/features/marketplace/model/appClusters";
import { readAppMeta } from "@/features/marketplace/model/appMeta";
import { framesWidgetsHere, hostsOf, widgetPlan, type WidgetHost, type WidgetPlan } from "@/features/marketplace/model/appWidget";
import { customAppLink } from "@/features/marketplace/model/customApp";
import { appForbiddenOrigins } from "@/shared/lib/embed";

/** One tile column of the Apps desktop in px; a widget spans whole columns, and as many down. */
export const TILE_WIDTH = 104;

export interface OwnWidget {
  app: PageEntry;
  plan: WidgetPlan;
  /** Where "Open as app" goes: the app's own address. */
  href: string;
}

/** What this page is served from, and whether it frames widgets at all (ruling apps-os AO59, AO60). */
export const widgetHost = (): WidgetHost => ({ ownHosts: hostsOf(appForbiddenOrigins()), framesWidgets: framesWidgetsHere() });

/**
 * Whether a row of the app list is the reader's own. The list holds the reader's rows and the
 * published ones, so a published row is everyone's and a row that names another owner is
 * theirs; a row with no owner written comes from this computer's own list (one owner).
 */
export function isOwnApp(app: Pick<PageEntry, "ownerId" | "visibility">, readerId: string | null): boolean {
  if (app.visibility === "public") return false;
  return app.ownerId == null || (readerId !== null && readerId !== "" && app.ownerId.toLowerCase() === readerId.toLowerCase());
}

export function ownWidgets(apps: readonly PageEntry[], readerId: string | null, host: WidgetHost = widgetHost()): OwnWidget[] {
  return clusterApps(apps, "", () => false).widgets.flatMap((app) => {
    if (!isOwnApp(app, readerId)) return [];
    const plan = widgetPlan(readAppMeta(app), host);
    const link = customAppLink(app);
    return plan && link ? [{ app, plan, href: link.href }] : [];
  });
}

/**
 * Whether a page is the reader's own and nobody else's: the only page an app widget is drawn
 * on (ruling apps-os AO99). A page that does not say is not.
 */
export function isOwnPrivatePage(page: Pick<PageEntry, "ownerId" | "visibility"> | null | undefined, readerId: string | null): boolean {
  return page != null && readerId !== null && readerId !== "" && page.visibility === "private" && page.ownerId === readerId;
}
