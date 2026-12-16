/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   AppTile.tsx                                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { Ellipsis, Pause } from "lucide-react";

import { IconValueView } from "@osionos/ui/atoms/IconValueView";
import type { PageEntry } from "@/entities/page";
import { appMonogram } from "@/features/marketplace/model/appClusters";
import { APP_HEALTH_LABEL, useAppHealth } from "@/features/marketplace/model/appHealth";
import { customAppLink } from "@/features/marketplace/model/customApp";
import { launchApp } from "@/features/marketplace/model/marketplaceActions";
import { AppHealthDot } from "@/features/marketplace/ui/AppHealthDot";
import { PAUSED_LABEL, useBrowserPaused } from "@/shared/lib/webTab";
import { appTabId } from "@/widgets/workspace-grid/model/webTabActions";

import { openPrivateApp } from "../model/openPrivateApp";

/** `workspace`: an app the active workspace approved; it opens like a private one and is edited by its owner only. */
export type AppShelf = "private" | "workspace" | "installed" | "public";

interface Props {
  app: PageEntry;
  shelf: AppShelf;
  /** The app's detail or editor: the tile itself launches. */
  onDetails: () => void;
}

// Literal class names: the stylesheet is built from the strings it can find.
const TINTS = [
  "bg-[var(--osio-block-tint-blue-bg)] text-[var(--osio-block-tint-blue-fg)]",
  "bg-[var(--osio-block-tint-green-bg)] text-[var(--osio-block-tint-green-fg)]",
  "bg-[var(--osio-block-tint-orange-bg)] text-[var(--osio-block-tint-orange-fg)]",
  "bg-[var(--osio-block-tint-pink-bg)] text-[var(--osio-block-tint-pink-fg)]",
  "bg-[var(--osio-block-tint-purple-bg)] text-[var(--osio-block-tint-purple-fg)]",
  "bg-[var(--osio-block-tint-red-bg)] text-[var(--osio-block-tint-red-fg)]",
  "bg-[var(--osio-block-tint-yellow-bg)] text-[var(--osio-block-tint-yellow-fg)]",
  "bg-[var(--osio-block-tint-brown-bg)] text-[var(--osio-block-tint-brown-fg)]",
] as const;
const PLATE = "flex h-12 w-12 items-center justify-center rounded-xl";

const AppIcon: React.FC<{ app: PageEntry }> = ({ app }) => {
  if (app.icon) return <span className={`${PLATE} bg-[var(--osio-bg-subtle)]`}><IconValueView value={app.icon} size={28} /></span>;
  const { letter, tint } = appMonogram(app.title, TINTS.length);
  return <span aria-hidden="true" className={`${PLATE} text-xl font-semibold ${TINTS[tint]}`}>{letter}</span>;
};

const FACE = "flex w-full flex-col items-center gap-1.5 rounded-lg px-1 py-2 text-center transition-transform duration-100 hover:bg-[var(--osio-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--osio-accent)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100";

/** One app on the Apps desktop. A private app opens at its address (inside the desktop app, in a
 *  new browser tab on the web); an installed one opens its tab; a public one shows its page. */
export const AppTile: React.FC<Props> = ({ app, shelf, onDetails }) => {
  const health = useAppHealth(app._id);
  const byAddress = shelf === "private" || shelf === "workspace";
  const link = byAddress ? customAppLink(app) : null;
  const paused = useBrowserPaused(appTabId(app._id));
  const word = shelf === "public" ? "Get" : byAddress && !link ? "Address no longer opens" : health ? APP_HEALTH_LABEL[health] : null;
  const note = paused ? [word, PAUSED_LABEL].filter(Boolean).join(". ") : word;
  const face = (
    <>
      <span className="relative">
        <AppIcon app={app} />
        {health ? <AppHealthDot state={health} className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 ring-2 ring-[var(--osio-bg-page)]" /> : null}
        {paused ? <span aria-hidden="true" className="absolute -left-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--osio-bg-page)] text-[var(--osio-fg-muted)] ring-1 ring-[var(--osio-border-default)]"><Pause size={9} /></span> : null}
      </span>
      <span className="line-clamp-2 w-full break-words text-xs leading-tight text-[var(--osio-fg-default)]">{app.title}</span>
      {note ? <span className={shelf === "public" ? "text-3xs font-semibold uppercase text-[var(--osio-accent-text)]" : "sr-only"}>{note}</span> : null}
    </>
  );
  const openPrivate = (event: React.MouseEvent) => { if (link) openPrivateApp(app, link.href, event); };
  return (
    <div className="group relative w-24" title={note && shelf !== "public" ? `${app.title}: ${note}` : app.title}>
      {link ? (
        <a href={link.href} target="_blank" rel="noopener noreferrer" onClick={openPrivate} onAuxClick={(event) => { if (event.button === 1) openPrivate(event); }} className={FACE}>{face}</a>
      ) : (
        <button type="button" onClick={shelf === "installed" ? () => launchApp(app) : onDetails} className={FACE}>{face}</button>
      )}
      {shelf === "public" || shelf === "workspace" ? null : (
        <button type="button" onClick={onDetails} aria-label={`${app.title}: details`} className="osio-reveal absolute right-0 top-0 rounded-md p-1 text-[var(--osio-fg-subtle)] opacity-0 transition-opacity hover:text-[var(--osio-fg-default)] focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100">
          <Ellipsis size={14} />
        </button>
      )}
    </div>
  );
};
