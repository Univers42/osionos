/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appWidgetSlot.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// An app widget block (content `osionos-app:<id>`, src/shared/lib/embed/appWidgetRef.ts) draws
// through a slot the signed-in shell provides. A surface that provides none, is not a live
// editor or names no page draws the card below and asks for nothing: the public page, hover
// previews, exports and any surface nobody thought of (ruling apps-os AO61, AO99, AO103).

import React, { Suspense, createContext, useContext } from "react";

import { ReadOnlyEmbedModeContext } from "./readOnlyEmbedMode";

export interface AppWidgetSlotProps {
  /** Null: the block waits for its owner to pick an app. */
  appId: string | null;
  /** The page the block is on: the slot rules on whose page it is. */
  pageId: string;
  /** Present in an editor that may change the block. */
  onPick?: (appId: string) => void;
}

/** What draws an app widget block; null where nothing may. */
export const AppWidgetSlotContext = createContext<((props: AppWidgetSlotProps) => React.ReactNode) | null>(null);

/** The page a live editor shows; null outside one. */
export const AppWidgetPageContext = createContext<string | null>(null);

export const APP_WIDGET_NOT_HERE = "Not approved here";

/** The card every app widget block is until something may draw it. It loads nothing. */
export const AppWidgetHeld: React.FC<{ note?: string }> = ({ note = APP_WIDGET_NOT_HERE }) => (
  <div role="status" data-app-widget="held" className="flex w-full items-center gap-3 rounded-[var(--osio-radius-panel)] bg-[var(--osio-bg-subtle)] px-3 py-3 text-sm text-[var(--osio-fg-muted)]">
    <span className="font-medium text-[var(--osio-fg-default)]">App widget</span>
    <span>{note}</span>
  </div>
);

export const AppWidgetBlockView: React.FC<{ appId: string | null; onPick?: (appId: string) => void }> = ({ appId, onPick }) => {
  const draw = useContext(AppWidgetSlotContext);
  const mode = useContext(ReadOnlyEmbedModeContext);
  const pageId = useContext(AppWidgetPageContext);
  if (draw === null || mode !== "live" || pageId === null) return <AppWidgetHeld />;
  return (
    <Suspense fallback={<AppWidgetHeld note="Loading." />}>{draw({ appId, pageId, onPick })}</Suspense>
  );
};
