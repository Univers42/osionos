/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appsDatabaseModel.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The Apps desktop as a database of the kit: one row per app, with what the desktop already
// knows about it as properties, so the kit's own views group, sort and search them (ruling
// apps-os S8, AO121-AO132).
//
// The rows are computed on this device from the lists the desktop already reads; nothing here
// asks a server. A row carries no address to open: opening re-reads the app by its id
// (openApp.ts), so a row's text can never decide where an app goes (AO128).
// The schema is locked and owned by the host, with text, select and title properties only:
// no button, link, file or formula a stored view could turn into a request (AO121, AO124).

import type { DatabaseSchema, NotionState, Page, SelectOption, ViewConfig } from "@notion-db/contract-types";

import type { PageEntry } from "@/entities/page";
import { appMonogram } from "@/features/marketplace/model/appClusters";
import { APP_HEALTH_LABEL, appHealthSummary, type AppHealthState } from "@/features/marketplace/model/appHealth";
import { networkLabel } from "@/features/marketplace/model/appHealthDetail";
import { readAppMeta } from "@/features/marketplace/model/appMeta";
import { customAppLink } from "@/features/marketplace/model/customApp";
import type { SystemApp } from "@/features/marketplace/model/systemApps";
import { UNKNOWN_TIME } from "@/widgets/database-view/model/readOnlyPersist";
import { safeCardIcon } from "@/widgets/database-view/model/homeLiveEntries";

import { ON_THIS_COMPUTER, SHELF_NAME, type AppShelf } from "./openApp";

/** Not a `baas:` id and not a page's: nothing but the Apps desktop mounts it (AO126). */
export const APPS_DB_ID = "osionos-apps";
export const APPS_VIEW = { cards: "osionos-apps-cards", byNetwork: "osionos-apps-by-network" } as const;
export const APP_PROP = {
  name: "app-name", where: "app-where", host: "app-host", network: "app-network", health: "app-health", company: "app-company",
} as const;

/** The shelves of the Apps desktop, in the order they are shown. */
export const APP_PLACES = [SHELF_NAME.private, SHELF_NAME.workspace, ON_THIS_COMPUTER, SHELF_NAME.installed, SHELF_NAME.public] as const;
export type AppPlace = (typeof APP_PLACES)[number];

const NAMED = "A named address";
const THIS_COMPUTER = "This computer";
const NETWORKS = [THIS_COMPUTER, "Your network", "Your tailnet", "The internet", NAMED] as const;
const GONE = "No longer on this computer";
const PROGRAM_ROW = "program:";

/** The row of a program of this computer: never the id of an app, whatever main named it. */
export const programRowId = (programId: string): string => `${PROGRAM_ROW}${programId}`;
/** The program a row stands for; null for an app's row. */
export const rowProgramId = (rowId: string): string | null => (rowId.startsWith(PROGRAM_ROW) ? rowId.slice(PROGRAM_ROW.length) : null);
const NOT_CHECKED = "Not checked";
const HEALTH_STATES = Object.keys(APP_HEALTH_LABEL) as AppHealthState[];
const COLORS = ["default", "blue", "green", "orange", "purple", "pink", "brown", "yellow", "red", "gray"];

export const appOption = (kind: "where" | "network" | "health", value: string): string => `${kind}-${value.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`;
const options = (kind: Parameters<typeof appOption>[0], values: readonly string[]): SelectOption[] =>
  values.map((value, index) => ({ id: appOption(kind, value), value, color: COLORS[index % COLORS.length] }));

export function appsSchema(): DatabaseSchema {
  return {
    id: APPS_DB_ID,
    name: "Apps",
    titlePropertyId: APP_PROP.name,
    readOnly: true,
    locked: true,
    locksManagedByHost: true,
    properties: {
      [APP_PROP.name]: { id: APP_PROP.name, name: "Name", type: "title" },
      [APP_PROP.where]: { id: APP_PROP.where, name: "Where", type: "select", options: options("where", APP_PLACES) },
      [APP_PROP.host]: { id: APP_PROP.host, name: "Address", type: "text" },
      [APP_PROP.network]: { id: APP_PROP.network, name: "Network", type: "select", options: options("network", NETWORKS) },
      [APP_PROP.health]: { id: APP_PROP.health, name: "Health", type: "select", options: options("health", [NOT_CHECKED, ...HEALTH_STATES.map((state) => APP_HEALTH_LABEL[state])]) },
      [APP_PROP.company]: { id: APP_PROP.company, name: "By", type: "text" },
    },
  };
}

const view = (id: string, name: string, type: ViewConfig["type"], extra: Partial<ViewConfig>): ViewConfig => ({
  id, databaseId: APPS_DB_ID, name, type, filters: [], filterConjunction: "and", sorts: [{ id: `${id}-by-name`, propertyId: APP_PROP.name, direction: "asc" }],
  visibleProperties: [APP_PROP.where, APP_PROP.host, APP_PROP.health], settings: {}, ...extra,
});

type GroupedBy = typeof APP_PROP.where | typeof APP_PROP.network;
const GROUP_VALUES: Readonly<Record<GroupedBy, readonly string[]>> = {
  [APP_PROP.where]: APP_PLACES.map((place) => appOption("where", place)),
  [APP_PROP.network]: NETWORKS.map((network) => appOption("network", network)),
};

/** A shelf or a network no row is on draws no header: the kit lists every option otherwise. */
const groupedBy = (propertyId: GroupedBy, rows: readonly Page[]): ViewConfig["grouping"] => {
  const used = new Set(rows.map((row) => row.properties[propertyId]));
  return { propertyId, sort: "manual", hiddenGroups: GROUP_VALUES[propertyId].filter((id) => !used.has(id)) };
};

/** Cards only, with no setting that changes what a click does (AO125). The first letter or
 *  the emoji is the card's cover, so the title does not repeat it. A table joins when the
 *  kit's table stops offering editors on a database that takes no write. */
export function appsViews(rows: readonly Page[] = []): NotionState["views"] {
  const cards = { cardPreview: "page_cover", cardSize: "small", showTitle: false, showPageIcon: false } as const;
  return {
    [APPS_VIEW.cards]: view(APPS_VIEW.cards, "Apps", "gallery", { grouping: groupedBy(APP_PROP.where, rows), visibleProperties: [APP_PROP.host, APP_PROP.company, APP_PROP.health], settings: cards }),
    [APPS_VIEW.byNetwork]: view(APPS_VIEW.byNetwork, "By network", "gallery", { grouping: groupedBy(APP_PROP.network, rows), visibleProperties: [APP_PROP.where, APP_PROP.health], settings: cards }),
  };
}

export interface AppShelfRows {
  shelf: AppShelf;
  apps: readonly PageEntry[];
}


type HealthByApp = Readonly<Record<string, Readonly<Record<string, AppHealthState>>>>;

/** A card's face: the app's own emoji, else its first letter. Never an address a card would load (AO124). */
const face = (app: PageEntry): string => safeCardIcon(app.icon) ?? appMonogram(app.title, 1).letter;

function appRow(app: PageEntry, place: AppPlace, health: HealthByApp): Page {
  const meta = readAppMeta(app);
  const link = customAppLink(app);
  const state = appHealthSummary(health[app._id]);
  const at = app.updatedAt ?? UNKNOWN_TIME;
  return {
    id: app._id, databaseId: APPS_DB_ID, icon: face(app), content: [], createdAt: at, updatedAt: at, createdBy: "", lastEditedBy: "",
    properties: {
      [APP_PROP.name]: app.title || "Untitled",
      [APP_PROP.where]: appOption("where", place),
      [APP_PROP.host]: link?.displayHost ?? "",
      [APP_PROP.network]: link ? appOption("network", networkLabel(meta.endpoints[0]?.network ?? null) ?? NAMED) : "",
      [APP_PROP.health]: appOption("health", state ? APP_HEALTH_LABEL[state] : NOT_CHECKED),
      [APP_PROP.company]: meta.company,
    },
  };
}

/** A program of this computer: its name and where it runs. It has no address and no health,
 *  and its row holds no path: starting it names its id to the desktop (AO109). */
function programRow(program: SystemApp): Page {
  return {
    id: programRowId(program.id), databaseId: APPS_DB_ID, icon: appMonogram(program.name, 1).letter, content: [],
    createdAt: UNKNOWN_TIME, updatedAt: UNKNOWN_TIME, createdBy: "", lastEditedBy: "",
    properties: {
      [APP_PROP.name]: program.name || "Untitled",
      [APP_PROP.where]: appOption("where", ON_THIS_COMPUTER),
      [APP_PROP.host]: program.missing ? GONE : "",
      [APP_PROP.network]: appOption("network", THIS_COMPUTER),
      [APP_PROP.health]: "",
      [APP_PROP.company]: "",
    },
  };
}

/** The whole database. An app on two shelves keeps the first one it is on. */
export function appsState(shelves: readonly AppShelfRows[], health: HealthByApp, programs: readonly SystemApp[] = []): NotionState {
  const pages: Record<string, Page> = {};
  for (const { shelf, apps } of shelves) {
    for (const app of apps) pages[app._id] ??= appRow(app, SHELF_NAME[shelf], health);
  }
  for (const program of programs) pages[programRowId(program.id)] = programRow(program);
  return { databases: { [APPS_DB_ID]: appsSchema() }, pages, views: appsViews(Object.values(pages)) };
}
