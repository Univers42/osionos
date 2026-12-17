/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   openApp.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// What opening an app does, decided once for a tile and for a card of the apps database
// (ruling apps-os AO127, AO128). The address is read from the app's own record when the open
// is decided, through the same check a link is drawn with, so nothing shown on screen (a row's
// text, a stale tile) can send an app anywhere else.

import type { PageEntry } from "@/entities/page";
import { customAppLink } from "@/features/marketplace/model/customApp";
import { launchApp } from "@/features/marketplace/model/marketplaceActions";
import type { SystemApp } from "@/features/marketplace/model/systemApps";
import { openSystemProgram } from "@/widgets/workspace-grid/model/programTabActions";

import { launchPrivateApp } from "./openPrivateApp";

/** `workspace`: an app the active workspace approved; it opens like a private one and is edited by its owner only. */
export type AppShelf = "private" | "workspace" | "installed" | "public";

/** A shelf's name, in both looks of the Apps desktop. */
export const SHELF_NAME = { private: "Private", workspace: "Workspace", installed: "Installed", public: "Public" } as const satisfies Record<AppShelf, string>;
/** The shelf of the programs of this computer. */
export const ON_THIS_COMPUTER = "On this computer";

export type AppOpening =
  /** One of the owner's or the workspace's own apps, at its address. */
  | { kind: "address"; app: PageEntry; href: string }
  /** An app of the catalogue the owner installed: its tab. */
  | { kind: "installed"; app: PageEntry }
  /** A catalogue app not installed, or an own app whose address no longer opens: its page. */
  | { kind: "details"; app: PageEntry }
  /** A program of this computer, by the id the desktop listed (AO109): inside osionos where the
   *  desktop can hold it, or as the web address the owner set; else in its own window. */
  | { kind: "program"; id: string; name: string; opensAs?: SystemApp["opensAs"] }
  /** A program whose file is gone: nothing to start. */
  | { kind: "nothing" };

export const programOpening = (program: Pick<SystemApp, "id" | "name" | "missing" | "opensAs">): AppOpening =>
  program.missing ? { kind: "nothing" } : { kind: "program", id: program.id, name: program.name, opensAs: program.opensAs };

export function appOpening(app: PageEntry, shelf: AppShelf): AppOpening {
  const link = shelf === "private" || shelf === "workspace" ? customAppLink(app) : null;
  if (link) return { kind: "address", app, href: link.href };
  return shelf === "installed" ? { kind: "installed", app } : { kind: "details", app };
}

export interface OpenHow {
  /** The app starts without taking the pane (a middle click, or Ctrl or Cmd held). */
  background: boolean;
  details: (app: PageEntry) => void;
}

/** Opens with no link under the pointer: a card, a launcher row. */
export function openApp(opening: AppOpening, how: OpenHow): void {
  if (opening.kind === "address") launchPrivateApp(opening.app, opening.href, how.background);
  else if (opening.kind === "installed") launchApp(opening.app);
  else if (opening.kind === "details") how.details(opening.app);
  else if (opening.kind === "program") void openSystemProgram(opening);
}
