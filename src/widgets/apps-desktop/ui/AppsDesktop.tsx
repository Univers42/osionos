/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   AppsDesktop.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutGrid, Monitor, Plus, Table2 } from "lucide-react";

import type { PageEntry } from "@/entities/page";
import { clusterApps, desktopRows, tileColumns, widgetRows, type DesktopRow, type WidgetCell, type WidgetRow } from "@/features/marketplace/model/appClusters";
import { connectAppHealth } from "@/features/marketplace/model/appHealth";
import { useInstalledApps } from "@/features/marketplace/model/useInstalledApps";
import { useMarketplaceApps } from "@/features/marketplace/model/useMarketplaceApps";
import { connectSystemApps, hasSystemApps, shownSystemApps, useSystemAppsStore, type SystemApp } from "@/features/marketplace/model/systemApps";
import { approvedApps } from "@/features/marketplace/model/workspaceApps";
import { useWorkspaceApps } from "@/features/marketplace/model/workspaceAppsApi";
import { useUserStore } from "@/features/auth";
import { DROP_TARGET, useAppDrop } from "@/features/marketplace/ui/useAppDrop";
import { useMarketplaceSheets } from "@/features/marketplace/ui/useMarketplaceSheets";
import { getActivePageUserId } from "@/shared/api/client";
import { PanelSectionLabel } from "@/shared/ui";
import { VirtualWindow } from "@/shared/ui/virtual-window/VirtualWindow";

import type { AppShelfRows } from "../model/appsDatabaseModel";
import { useAppsLook, type AppsLook } from "../model/appsDesktopLook";
import { ON_THIS_COMPUTER, SHELF_NAME, type AppShelf } from "../model/openApp";
import { TILE_WIDTH, ownWidgets, type OwnWidget } from "../model/ownWidgets";
import { AppTile } from "./AppTile";
import { ProgramNotice } from "./ProgramNotice";
import { SystemAppTile } from "./SystemAppTile";
import { SystemPathSheet } from "./SystemPathSheet";
import { WidgetTile } from "./WidgetTile";

// The database kit is a large chunk: it loads when its look is chosen, not with the desktop.
const AppsDatabase = lazy(() => import("./AppsDatabase"));

const LOOKS: ReadonlyArray<{ look: AppsLook; label: string; Icon: typeof LayoutGrid }> = [
  { look: "tiles", label: "Tiles", Icon: LayoutGrid },
  { look: "database", label: "Database", Icon: Table2 },
];

// The two row heights, in px. The grid draws only the rows on screen, so a catalogue of
// thousands costs what one screen of tiles costs.
const ROW_HEIGHT = { label: 40, tiles: 112 } as const;
// A widget spans whole tile columns, and as many of the same step down; the gap is the tiles' own.
const TILE_GAP = 8;

// A web app of the account's, or a program of this computer (ruling apps-os AO109).
type Tile = { app: PageEntry; shelf: AppShelf } | { system: SystemApp };
type Row = DesktopRow<Tile> | WidgetRow<OwnWidget>;

const rowHeight = (row: Row | undefined): number => (row?.kind === "widgets" ? row.h * TILE_WIDTH : ROW_HEIGHT[row?.kind ?? "tiles"]);

/** Each of the owner's apps that has a widget, with how it is drawn: read once per catalogue,
 *  so a keystroke in the search reads no record again. */
function useWidgets(apps: readonly PageEntry[]): ReadonlyMap<PageEntry, WidgetCell<OwnWidget>> {
  return useMemo(() => new Map(ownWidgets(apps, getActivePageUserId()).map((item) => [item.app, { item, w: item.plan.w, h: item.plan.h }])), [apps]);
}

/** How many tiles fit across the element, kept current as it resizes. */
function useColumns(ref: React.RefObject<HTMLElement | null>): number {
  const [columns, setColumns] = useState(1);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const measure = () => setColumns(tileColumns(node.clientWidth, TILE_WIDTH));
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, [ref]);
  return columns;
}

/** The Apps desktop: every app this account can open, as tiles on three shelves. Opening it
 *  asks no app anything (ruling apps-os AO24); health shows for apps opened in this run. */
export const AppsDesktop: React.FC = () => {
  const { apps, loading, error, reload } = useMarketplaceApps();
  const install = useInstalledApps();
  const [query, setQuery] = useState("");
  const { open, add, addNamed, sheets } = useMarketplaceSheets(reload);
  const { dropProps, refusal } = useAppDrop(addNamed);
  const grid = useRef<HTMLDivElement | null>(null);
  const columns = useColumns(grid);
  useEffect(() => useInstalledApps.getState().load(), []);
  useEffect(() => void connectAppHealth(), []);
  useEffect(() => void connectSystemApps(), []);
  const systemApps = useSystemAppsStore((s) => s.view?.apps);
  const systemRefusal = useSystemAppsStore((s) => s.refusal);
  const [pathOpen, setPathOpen] = useState(false);

  const workspace = useUserStore((s) => s.activeWorkspace());
  const shared = useWorkspaceApps(workspace?._id, true).apps;

  const widgets = useWidgets(apps);
  const look = useAppsLook((s) => s.look);
  const setLook = useAppsLook((s) => s.setLook);
  // The account's web apps, shelf by shelf, for both looks. What the workspace approved sits
  // right after the owner's own apps.
  const { shelves, shownWidgets } = useMemo(() => {
    const clusters = clusterApps(apps, query, install.isInstalled);
    const web: AppShelfRows[] = [
      { shelf: "private", apps: clusters.mine },
      { shelf: "workspace", apps: approvedApps(shared, query) },
      { shelf: "installed", apps: clusters.installed },
      { shelf: "public", apps: clusters.recommended },
    ];
    return { shelves: web, shownWidgets: clusters.widgets.flatMap((app) => widgets.get(app) ?? []) };
  }, [apps, query, install, shared, widgets]);
  const programs = useMemo(() => shownSystemApps(systemApps ?? [], query), [systemApps, query]);
  const rows = useMemo<Row[]>(() => {
    const [mine, approved, ...rest] = shelves.map(({ shelf, apps: listed }) => ({
      label: shelf === "workspace" ? workspace?.name ?? SHELF_NAME.workspace : SHELF_NAME[shelf],
      items: listed.map((app): Tile => ({ app, shelf })),
    }));
    const computer = { label: ON_THIS_COMPUTER, items: programs.map((system): Tile => ({ system })) };
    // An empty shelf draws nothing.
    return [...widgetRows("Widgets", shownWidgets, columns), ...desktopRows([mine, approved, computer, ...rest], columns)];
  }, [shelves, shownWidgets, columns, workspace?.name, programs]);
  // A new function whenever the rows change: the window measures again only then, which is
  // what makes a row that kept its place but changed its height take the new one.
  const rowKey = useCallback((index: number) => (rows.length > index ? index : -1), [rows]);
  const empty = !loading && rows.length === 0;
  // Both looks say the same thing when there is nothing to show: an empty database is a bare toolbar.
  const nothingShown = (
    <div className="flex flex-col items-center gap-2 px-4 py-16 text-center">
      <LayoutGrid size={28} strokeWidth={1.5} className="text-[var(--osio-fg-subtle)]" aria-hidden="true" />
      <p className="text-sm text-[var(--osio-fg-subtle)]">{error ? "Apps are unavailable right now." : query ? "No app matches that search." : "No apps yet. Add one by its address, or drop a link or a shortcut here."}</p>
    </div>
  );

  return (
    <section aria-label="Apps desktop" className={`flex h-full min-h-0 flex-col ${DROP_TARGET}`} {...dropProps}>
      <header className="flex items-center gap-2 px-6 pb-2 pt-5">
        <h1 className="mr-auto text-lg font-semibold text-[var(--osio-fg-default)]">Apps</h1>
        <input
          name="search-apps-on-desktop"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search apps"
          aria-label="Search apps"
          className="w-56 max-w-[40vw] rounded-md border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] px-2 py-1.5 text-sm text-[var(--osio-fg-default)] placeholder:text-[var(--osio-fg-subtle)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--osio-accent)]"
        />
        <div role="radiogroup" aria-label="Show apps as" className="flex shrink-0 overflow-hidden rounded-md border border-[var(--osio-border-default)]">
          {LOOKS.map(({ look: option, label, Icon }) => (
            <button key={option} type="button" role="radio" aria-checked={look === option} onClick={() => setLook(option)} title={label} aria-label={label} className={`flex items-center px-2 py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--osio-accent)] ${look === option ? "bg-[var(--osio-bg-hover)] text-[var(--osio-fg-default)]" : "text-[var(--osio-fg-muted)] hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)]"}`}>
              <Icon size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
        {hasSystemApps() ? (
          <button type="button" onClick={() => setPathOpen(true)} className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--osio-border-default)] px-2 py-1.5 text-sm text-[var(--osio-fg-muted)] hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)]">
            <Monitor size={16} aria-hidden="true" />
            This computer
          </button>
        ) : null}
        <button type="button" onClick={add} className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--osio-border-default)] px-2 py-1.5 text-sm text-[var(--osio-fg-muted)] hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)]">
          <Plus size={16} aria-hidden="true" />
          Add app
        </button>
      </header>
      {refusal || systemRefusal ? <p role="status" className="px-6 pb-1 text-xs text-[var(--osio-danger)]">{refusal ?? systemRefusal}</p> : null}
      <ProgramNotice />
      {look === "database" ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8">
          {shownWidgets.length > 0 ? (
            <div className="flex flex-wrap gap-2 pb-4">
              {shownWidgets.map(({ item, w, h }) => <WidgetTile key={item.app._id} app={item.app} plan={item.plan} href={item.href} width={w * TILE_WIDTH - TILE_GAP} height={h * TILE_WIDTH - TILE_GAP} />)}
            </div>
          ) : null}
          {empty ? nothingShown : (
            <Suspense fallback={<p role="status" className="py-8 text-sm text-[var(--osio-fg-subtle)]">Loading.</p>}>
              <AppsDatabase shelves={shelves} programs={programs} onDetails={open} />
            </Suspense>
          )}
        </div>
      ) : (
      <div ref={grid} className="min-h-0 flex-1 overflow-y-auto px-6 pb-8">
        <VirtualWindow count={rows.length} getScrollElement={() => grid.current} estimateSize={(index) => rowHeight(rows[index])} getItemKey={rowKey} overscan={4}>
          {({ items, totalSize }) => empty ? nothingShown : (
            <div style={{ height: totalSize, position: "relative" }}>
              {items.map((item) => {
                const row = rows[item.index];
                if (!row) return null;
                return (
                  <div key={item.key} style={{ position: "absolute", top: 0, left: 0, right: 0, height: item.size, transform: `translateY(${item.start}px)` }}>
                    {row.kind === "label" ? (
                      <PanelSectionLabel as="h2" className="flex h-full items-end gap-2 pb-1.5">
                        {row.label}
                        <span className="font-normal text-[var(--osio-fg-subtle)]">{row.count}</span>
                      </PanelSectionLabel>
                    ) : row.kind === "widgets" ? (
                      <div className="flex gap-2">
                        {row.cells.map(({ item, w, h }) => <WidgetTile key={item.app._id} app={item.app} plan={item.plan} href={item.href} width={w * TILE_WIDTH - TILE_GAP} height={h * TILE_WIDTH - TILE_GAP} />)}
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        {row.items.map((tile) => ("system" in tile ? <SystemAppTile key={`system:${tile.system.id}`} app={tile.system} onPrivateAdded={reload} /> : <AppTile key={`${tile.shelf}:${tile.app._id}`} app={tile.app} shelf={tile.shelf} onDetails={() => open(tile.app)} />))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </VirtualWindow>
      </div>
      )}
      {sheets}
      {pathOpen ? <SystemPathSheet onClose={() => setPathOpen(false)} /> : null}
    </section>
  );
};
