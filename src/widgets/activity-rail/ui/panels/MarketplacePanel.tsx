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

import React, { useEffect, useMemo, useState } from "react";
import { Store, Plus } from "lucide-react";

import { useMarketplaceApps } from "@/features/marketplace/model/useMarketplaceApps";
import { useInstalledApps } from "@/features/marketplace/model/useInstalledApps";
import { readAppMeta } from "@/features/marketplace/model/appMeta";
import { clusterApps } from "@/features/marketplace/model/appClusters";
import { BUILT_IN_APP_IDENTIFIERS } from "@/features/marketplace/model/installedAppLauncher";
import { MarketplaceAppRow } from "@/features/marketplace/ui/MarketplaceAppRow";
import { DROP_TARGET, useAppDrop } from "@/features/marketplace/ui/useAppDrop";
import { useMarketplaceSheets } from "@/features/marketplace/ui/useMarketplaceSheets";
import { customAppLink } from "@/features/marketplace/model/customApp";
import { openPrivateApp } from "@/widgets/apps-desktop/model/openPrivateApp";
import { connectAppHealth, hasAppHealth } from "@/features/marketplace/model/appHealth";
import { PanelSectionLabel } from "@/shared/ui";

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

  const { mine, drafts, installed, recommended } = useMemo(() => clusterApps(apps, query, install.isInstalled), [apps, query, install]);

  const section = (label: string, list: typeof apps) =>
    list.length ? (
      <div>
        <PanelSectionLabel className="px-2 pb-1 pt-2">{label}</PanelSectionLabel>
        {list.map((app) => {
          const meta = readAppMeta(app);
          const isBuiltIn = BUILT_IN_APP_IDENTIFIERS.has(meta.identifier);
          const link = meta.custom ? customAppLink(app) : undefined;
          return (
            <MarketplaceAppRow
              key={app._id}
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
        })}
      </div>
    ) : null;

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
      <nav aria-label="Marketplace" className="flex-1 overflow-y-auto px-2 pb-5">
        {!loading && (error || apps.length === 0) ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <Store size={24} strokeWidth={1.5} className="text-[var(--osio-fg-subtle)]" />
            <p className="text-xs text-[var(--osio-fg-subtle)]">{error ? "Marketplace unavailable." : "No apps yet — add one with +."}</p>
          </div>
        ) : (
          <>
            {section("Your apps", mine)}
            {section("Your drafts", drafts)}
            {section("Installed", installed)}
            {section("Recommended", recommended)}
          </>
        )}
      </nav>
      {sheets}
    </div>
  );
};
