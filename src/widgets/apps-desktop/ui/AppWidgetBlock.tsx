/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   AppWidgetBlock.tsx                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// What draws a page's app widget block (src/entities/block/ui/appWidgetSlot.tsx), provided by
// the signed-in shell. It draws a widget only on the reader's own private page and only for
// one of the reader's own apps: the block's id comes from the page, which anyone who can edit
// it may have written, so everything else is taken from the reader's side (ruling apps-os
// AO97, AO99). The card opens nothing and checks nothing (AO101).

import React, { useEffect, useState } from "react";

import { AppWidgetHeld, type AppWidgetSlotProps } from "@/entities/block/ui/appWidgetSlot";
import { ownedApps } from "@/features/marketplace/model/useMarketplaceApps";
import { getActivePageUserId } from "@/shared/api/client";
import { createLoadGate } from "@/shared/lib/load-gate/loadGate";
import { usePageStore } from "@/store/usePageStore";

import { TILE_WIDTH, isOwnPrivatePage, ownWidgets, type OwnWidget } from "../model/ownWidgets";
import { WidgetTile } from "./WidgetTile";

/** AO100: page blocks wait in a line of their own, so a page full of them never holds the
 *  Apps desktop's frames back. */
export const PAGE_WIDGET_LOADS_AT_ONCE = 2;
const pageGate = createLoadGate(PAGE_WIDGET_LOADS_AT_ONCE);

/**
 * The reader's own widgets, or null until they are read. Every block on screen shares one
 * reading of the app list (AO102).
 * Caveat: read when the block mounts. A widget switched on afterwards shows once the page is
 * opened again.
 */
function useOwnWidgets(wanted: boolean): readonly OwnWidget[] | null {
  const [widgets, setWidgets] = useState<readonly OwnWidget[] | null>(null);
  useEffect(() => {
    if (!wanted) return undefined;
    let alive = true;
    void ownedApps.read().then((apps) => {
      if (alive) setWidgets(ownWidgets(apps, getActivePageUserId()));
    });
    return () => {
      alive = false;
    };
  }, [wanted]);
  return widgets;
}

const PICK = "rounded-md border border-[var(--osio-border-default)] px-2 py-1 text-sm text-[var(--osio-fg-default)] hover:bg-[var(--osio-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--osio-accent)]";

const AppWidgetPicker: React.FC<{ widgets: readonly OwnWidget[]; onPick: (appId: string) => void }> = ({ widgets, onPick }) => {
  if (widgets.length === 0) return <AppWidgetHeld note="None of your apps has a widget. Switch one on in an app's details, on the Apps desktop." />;
  return (
    <div role="group" aria-label="Pick an app widget" className="flex w-full flex-wrap items-center gap-2 rounded-[var(--osio-radius-panel)] bg-[var(--osio-bg-subtle)] px-3 py-3 text-sm text-[var(--osio-fg-muted)]">
      <span>Show the widget of:</span>
      {widgets.map(({ app, plan }) => (
        <button key={app._id} type="button" className={PICK} onClick={() => onPick(app._id)}>
          {app.title} <span className="text-[var(--osio-fg-muted)]">{plan.displayHost}</span>
        </button>
      ))}
    </div>
  );
};

export const AppWidgetBlock: React.FC<AppWidgetSlotProps> = ({ appId, pageId, onPick }) => {
  const isMine = usePageStore((s) => isOwnPrivatePage(s.pageById(pageId), getActivePageUserId()));
  const widgets = useOwnWidgets(isMine);
  if (!isMine) return <AppWidgetHeld />;
  if (widgets === null) return <AppWidgetHeld note="Loading." />;
  if (appId === null) return onPick ? <AppWidgetPicker widgets={widgets} onPick={onPick} /> : <AppWidgetHeld />;
  const widget = widgets.find(({ app }) => app._id === appId);
  if (!widget) return <AppWidgetHeld />;
  const { app, plan, href } = widget;
  return <WidgetTile app={app} plan={plan} href={href} width={plan.w * TILE_WIDTH} height={plan.h * TILE_WIDTH} gate={pageGate} opens={false} />;
};
