/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   SystemAppTile.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";

import { appMonogram } from "@/features/marketplace/model/appClusters";
import { canChooseOpensAs, useSystemAppIcon, type SystemApp } from "@/features/marketplace/model/systemApps";

import { openApp, programOpening } from "../model/openApp";
import { SystemAppMenu, systemAppLeave } from "./SystemAppMenu";

// The same plate and tints as a web app's tile (AppTile.tsx), so the shelves read as one desktop.
const TINTS = [
  "bg-[var(--osio-block-tint-blue-bg)] text-[var(--osio-block-tint-blue-fg)]",
  "bg-[var(--osio-block-tint-green-bg)] text-[var(--osio-block-tint-green-fg)]",
  "bg-[var(--osio-block-tint-orange-bg)] text-[var(--osio-block-tint-orange-fg)]",
  "bg-[var(--osio-block-tint-purple-bg)] text-[var(--osio-block-tint-purple-fg)]",
] as const;
const PLATE = "flex h-12 w-12 items-center justify-center rounded-xl";
const FACE = "flex w-full flex-col items-center gap-1.5 rounded-lg px-1 py-2 text-center transition-transform duration-100 hover:bg-[var(--osio-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--osio-accent)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100";

const SystemIcon: React.FC<{ app: SystemApp }> = ({ app }) => {
  const url = useSystemAppIcon(app.id);
  // The desktop's own icon (a data URL main checked is a PNG or an SVG, AO115), drawn as an image only.
  if (url) return <span className={PLATE}><img src={url} alt="" width={44} height={44} decoding="async" draggable={false} className="h-11 w-11 object-contain" /></span>;
  const { letter, tint } = appMonogram(app.name, TINTS.length);
  return <span aria-hidden="true" className={`${PLATE} text-xl font-semibold ${TINTS[tint]}`}>{letter}</span>;
};

// A program has no details page: the opening for one never asks for it.
const NO_DETAILS = { background: false, details: () => undefined };

/** One program of this computer: a click starts it through the desktop, by its id (AO109), through
 *  the same opener as its card in the database look. */
export const SystemAppTile: React.FC<{ app: SystemApp; onPrivateAdded?: () => void }> = ({ app, onPrivateAdded }) => {
  // An older desktop cannot choose how a program opens: its tile keeps the one corner button.
  const leave = systemAppLeave(app);
  return (
    <div className="group relative w-24" title={app.missing ? `${app.name}: no longer on this computer` : app.name}>
      <button type="button" onClick={() => openApp(programOpening(app), NO_DETAILS)} disabled={app.missing} className={`${FACE} disabled:opacity-50`}>
        <SystemIcon app={app} />
        <span className="line-clamp-2 w-full break-words text-xs leading-tight text-[var(--osio-fg-default)]">{app.name}</span>
      </button>
      {canChooseOpensAs() ? <SystemAppMenu app={app} onPrivateAdded={onPrivateAdded} /> : <button type="button" onClick={() => void leave.act()} aria-label={`${app.name}: ${leave.label.toLowerCase()}`} title={leave.label} className="osio-reveal absolute right-0 top-0 rounded-md p-1 text-[var(--osio-fg-subtle)] opacity-0 transition-opacity hover:text-[var(--osio-fg-default)] focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100">
        <leave.Icon size={14} />
      </button>}
    </div>
  );
};
