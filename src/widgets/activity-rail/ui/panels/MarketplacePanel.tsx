/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   MarketplacePanel.tsx                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Store, Plus } from "lucide-react";

import { useMarketplaceApps } from "@/features/marketplace/model/useMarketplaceApps";
import { useInstalledApps } from "@/features/marketplace/model/useInstalledApps";
import { readAppMeta } from "@/features/marketplace/model/appMeta";
import { clusterApps, desktopRows } from "@/features/marketplace/model/appClusters";
import { BUILT_IN_APP_IDENTIFIERS } from "@/features/marketplace/model/installedAppLauncher";
import { MarketplaceAppRow } from "@/features/marketplace/ui/MarketplaceAppRow";
import { DROP_TARGET, useAppDrop } from "@/features/marketplace/ui/useAppDrop";
import { useMarketplaceSheets } from "@/features/marketplace/ui/useMarketplaceSheets";
import { customAppLink } from "@/features/marketplace/model/customApp";
import { openPrivateApp } from "@/widgets/apps-desktop/model/openPrivateApp";
import { connectAppHealth, hasAppHealth } from "@/features/marketplace/model/appHealth";
import { PanelSectionLabel } from "@/shared/ui";
import { VirtualWindow } from "@/shared/ui/virtual-window/VirtualWindow";

// First guesses in px; each row is measured once drawn, so these only place rows not yet seen.
const ROW_ESTIMATE = { label: 28, tiles: 68 } as const;
const SHELVES = [["Your apps", "mine"], ["Your drafts", "drafts"], ["Installed", "installed"], ["Recommended", "recommended"]] as const;

/** Extensions panel: Drafts / Installed / Recommended, search, "+ Add app", detail overlay + editor. */
export const MarketplacePanel: React.FC = () => {
  const { apps, loading, error, reload } = useMarketplaceApps();
  const install = useInstalledApps();
  const [query, setQuery] = useState("");
  const { open, add, addNamed, sheets } = useMarketplaceSheets(reload);
  const { dropProps, refusal } = useAppDrop(addNamed);
  useEffect(() => useInstalledApps.getState().load(), []);
  useEffect(() => void connectAppHealth(), []);
  const canCheck = hasAppHealth();

  const list = useRef<HTMLElement | null>(null);

  // One row per label and per app, so the list draws only what is on screen however long the
  // catalogue is.
  const rows = useMemo(() => {
    const clusters = clusterApps(apps, query, install.isInstalled);
    return desktopRows(SHELVES.map(([label, from]) => ({ label, items: clusters[from] })), 1);
  }, [apps, query, install]);
  const unavailable = !loading && (Boolean(error) || apps.length === 0);

  const appRow = (app: (typeof apps)[number]) => {
    const meta = readAppMeta(app);
    const isBuiltIn = BUILT_IN_APP_IDENTIFIERS.has(meta.identifier);
    const link = meta.custom ? customAppLink(app) : undefined;
    return (
      <MarketplaceAppRow
        app={app}
        installed={isBuiltIn || install.isInstalled(meta.identifier)}
        isDraft={!meta.published}
        isBuiltIn={isBuiltIn}
        isCustom={meta.custom}
        canCheck={canCheck}
        link={link}
        onLaunch={link ? (event) => openPrivateApp(app, link.href, event) : undefined}
        onOpen={() => open(app)}
        onInstall={meta.published ? () => install.install(app) : undefined}
        onConfig={() => open(app)}
      />
    );
  };

  return (
    <div className={`flex h-full flex-col ${DROP_TARGET}`} {...dropProps}>
      <div className="flex items-center gap-1.5 px-2 pt-2">
        <input name="search-apps-in-marketplace"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search apps in Marketplace"
          aria-label="Search apps in Marketplace"
          className="min-w-0 flex-1 rounded-md border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] px-2 py-1.5 text-sm text-[var(--osio-fg-default)] placeholder:text-[var(--osio-fg-subtle)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--osio-accent)]"
        />
        <button type="button" onClick={add} aria-label="Add app" title="Add an app" className="shrink-0 rounded-md border border-[var(--osio-border-default)] p-1.5 text-[var(--osio-fg-muted)] hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)]">
          <Plus size={16} />
        </button>
      </div>
      {refusal ? <p role="status" className="px-3 pt-1 text-xs text-[var(--osio-danger)]">{refusal}</p> : null}
      <nav ref={list} aria-label="Marketplace" className="flex-1 overflow-y-auto px-2 pb-5">
        <VirtualWindow count={unavailable ? 0 : rows.length} getScrollElement={() => list.current} estimateSize={(index) => ROW_ESTIMATE[rows[index]?.kind ?? "tiles"]} overscan={8}>
          {({ items, totalSize, measureElement }) => unavailable ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <Store size={24} strokeWidth={1.5} className="text-[var(--osio-fg-subtle)]" />
              <p className="text-xs text-[var(--osio-fg-subtle)]">{error ? "Marketplace unavailable." : "No apps yet — add one with +."}</p>
            </div>
          ) : (
            <div style={{ height: totalSize, position: "relative" }}>
              {items.map((item) => {
                const row = rows[item.index];
                if (!row) return null;
                return (
                  <div key={item.key} ref={measureElement} data-index={item.index} style={{ position: "absolute", top: 0, left: 0, right: 0, transform: `translateY(${item.start}px)` }}>
                    {row.kind === "label" ? <PanelSectionLabel className="px-2 pb-1 pt-2">{row.label}</PanelSectionLabel> : appRow(row.items[0])}
                  </div>
                );
              })}
            </div>
          )}
        </VirtualWindow>
      </nav>
      {sheets}
    </div>
  );
};
