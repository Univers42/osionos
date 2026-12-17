/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   BrowserStatus.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useEffect, useRef } from "react";

import { useHasBeenNearViewport } from "@/shared/lib/dom/useHasBeenNearViewport";
import { isPreviewAddress, previewName, type BrowserProblem } from "@/shared/lib/webTab";

import { PREVIEW_ENDED, problemMessage } from "../model/browserPaneView";
import { TOOL_BUTTON } from "./BrowserToolbar";

const ACTION = `${TOOL_BUTTON} border border-[var(--osio-border-default)] px-3 text-sm`;

const StatusBox: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div role="status" className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-[var(--osio-fg-muted)]">{children}</div>
);

/** A web tab restored from storage, or one whose view the desktop closed while it was on screen
 *  (ADR 0111 BD14, WM2): nothing loads until this is pressed. */
export const LoadPrompt: React.FC<{ host: string; onLoad: () => void }> = ({ host, onLoad }) => (
  <StatusBox>
    <p>This web tab is not loaded.</p>
    <button type="button" onClick={onLoad} className={ACTION}>{host ? `Load ${host}` : "Load the page"}</button>
  </StatusBox>
);

/** An app the desktop discarded while it was hidden (ruling apps-os AO28, AO30): it loads again the
 *  moment its tab is looked at, never while the tab is in the background, under its last picture
 *  when the desktop sent one. */
export const DiscardedApp: React.FC<{ title: string; picture: string | null; onSeen: () => void }> = ({ title, picture, onSeen }) => {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useHasBeenNearViewport(ref);
  useEffect(() => { if (seen) onSeen(); }, [seen, onSeen]);
  return (
    <div ref={ref} role="status" aria-label={`Opening ${title}`} className="relative h-full w-full overflow-hidden bg-[var(--osio-bg-page)]">
      {picture
        ? <img src={picture} alt="" draggable={false} className="h-full w-full object-cover object-left-top" />
        : <p className="flex h-full items-center justify-center p-6 text-sm text-[var(--osio-fg-muted)]">Opening {title}…</p>}
    </div>
  );
};

/** A tab whose closed view is loading again because its owner came back to it (WR-5). */
export const ReturningNotice: React.FC<{ host: string }> = ({ host }) => (
  <StatusBox><p>{host ? `Loading ${host}…` : "Loading the page…"}</p></StatusBox>
);

/** A preview restored from storage or whose token main dropped (ADR 0112 LP10): no Load, since the
 *  app never mints a token; only the Explorer asks main for a new one. */
export const EndedNotice: React.FC = () => <StatusBox><p>{PREVIEW_ENDED}</p></StatusBox>;

/** A preview has no external button: its URL means nothing outside this app (ADR 0112). */
export interface ProblemNoticeProps {
  problem: BrowserProblem;
  externalLabel?: string;
  onExternal?: () => void;
  onReload: () => void;
}

export const ProblemNotice: React.FC<ProblemNoticeProps> = ({ problem, externalLabel, onExternal, onReload }) => (
  <StatusBox>
    <p>{problemMessage(problem)}</p>
    <div className="flex gap-2">
      {problem.kind === "crashed" ? <button type="button" onClick={onReload} className={ACTION}>Reload</button> : null}
      {onExternal && externalLabel ? <button type="button" onClick={onExternal} className={ACTION}>{externalLabel}</button> : null}
    </div>
  </StatusBox>
);

/** The web frame's answer to a site that showed nothing in time; see WEB_FRAME_LOAD_TIMEOUT_MS. */
export const RefusedNotice: React.FC<{ onExternal: () => void }> = ({ onExternal }) => (
  <StatusBox>
    <p>This site did not show here. Sites that refuse to be embedded open in a new tab.</p>
    <button type="button" onClick={onExternal} className={ACTION}>Open in a new tab</button>
  </StatusBox>
);

/** Caveat: a preview runs as an opaque origin, like file:// (ADR 0112 LP23). A page that uses
 *  localStorage, fetches local JSON or loads module scripts breaks, and nothing here can tell it
 *  apart from a broken page; the page still reaches the public internet, so its author can learn
 *  it was opened. The line says so to the person, every time an HTML page shows; a PDF or an image
 *  runs no page script, so it says nothing there. */
const PREVIEW_LINE = "This preview runs as an opaque origin, like file://, so pages that use localStorage, fetch local JSON or load module scripts break. The page can reach the public internet as any browser page can, and can tell its author that it was opened.";
const PREVIEW_SHORT = "Local preview: isolated like file://, cannot read nearby files, can reach the internet.";

export const IsolationNotice: React.FC<{ url: string }> = ({ url }) =>
  isPreviewAddress(url) && /\.html?$/i.test(previewName(url)) ? (
    <p title={PREVIEW_LINE} className="truncate px-3 py-1 text-xs text-[var(--osio-fg-subtle)]">
      <span aria-hidden="true">{PREVIEW_SHORT}</span>
      <span className="sr-only">{PREVIEW_LINE}</span>
    </p>
  ) : null;

// Ruling OR12/OR14: an app opened from its web address runs in a held view with no permission
// prompts and no download shelf, and main freezes it while its tab is hidden. The owner reads that
// here rather than finding a call that never rings.
const INSIDE_APP_LINE = "This app opened from its web address, so calls, screen sharing, downloads and notifications do not work here. While its tab is hidden the app is paused: no timers, sound or notifications run.";
const INSIDE_APP_SHORT = "Opened from its web address: calls, screen sharing, downloads and notifications do not work. Paused while hidden.";

export const InsideAppNotice: React.FC = () => (
  <p title={INSIDE_APP_LINE} className="truncate px-3 py-1 text-xs text-[var(--osio-fg-muted)]">
    <span aria-hidden="true">{INSIDE_APP_SHORT}</span>
    <span className="sr-only">{INSIDE_APP_LINE}</span>
  </p>
);
