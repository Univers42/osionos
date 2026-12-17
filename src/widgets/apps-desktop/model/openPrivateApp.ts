/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   openPrivateApp.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// Opening one of the owner's own apps, from a tile or a marketplace row. The click is the
// owner's own act, so the desktop may now check the app's addresses (ruling apps-os AO19).
import type React from "react";

import type { PageEntry } from "@/entities/page";
import { checkAppHealth } from "@/features/marketplace/model/appHealth";
import { appTabsAvailable, webTabMode } from "@/shared/lib/webTab";
import { openAppTab, openWebTab } from "@/widgets/workspace-grid/model/webTabActions";

/** In a plain browser the link opens a new browser tab by itself and this only records the act.
 *  On the desktop the app opens in its own view (its own storage, its recorded address only)
 *  where the desktop has one, in a web tab otherwise. */
type LaunchClick = Pick<React.MouseEvent, "preventDefault"> & Partial<Pick<React.MouseEvent, "ctrlKey" | "metaKey" | "button">>;

/** A middle click, or a click with Ctrl or Cmd held: the app starts without taking the pane. */
export const wantsBackground = (event: LaunchClick): boolean => event.button === 1 || event.ctrlKey === true || event.metaKey === true;

export function openPrivateApp(app: Pick<PageEntry, "_id" | "title">, href: string, event: LaunchClick): void {
  checkAppHealth(app._id);
  if (webTabMode() !== "desktop") return;
  event.preventDefault();
  openOnDesktop(app, href, wantsBackground(event));
}

function openOnDesktop(app: Pick<PageEntry, "_id" | "title">, href: string, background: boolean): void {
  if (appTabsAvailable()) openAppTab({ appId: app._id, title: app.title, url: href }, { background });
  else openWebTab(href);
}

/** The same open with no link under the pointer (the launcher): a plain browser gets a new tab. */
export function launchPrivateApp(app: Pick<PageEntry, "_id" | "title">, href: string, background = false): void {
  checkAppHealth(app._id);
  if (webTabMode() === "desktop") openOnDesktop(app, href, background);
  else globalThis.open?.(href, "_blank", "noopener,noreferrer");
}
