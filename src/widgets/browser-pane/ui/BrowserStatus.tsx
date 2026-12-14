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

import React from "react";

import { isPreviewAddress, previewName, type BrowserProblem } from "@/shared/lib/webTab";

import { PREVIEW_ENDED, problemMessage } from "../model/browserPaneView";
import { TOOL_BUTTON } from "./BrowserToolbar";

const ACTION = `${TOOL_BUTTON} border border-[var(--osio-border-default)] px-3 text-sm`;

const StatusBox: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div role="status" className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-[var(--osio-fg-muted)]">{children}</div>
);

/** A web tab restored from storage, or one whose view the desktop closed to save memory
 *  (ADR 0111 BD14, WM2, WM3): nothing loads until this is pressed. */
export const LoadPrompt: React.FC<{ host: string; onLoad: () => void }> = ({ host, onLoad }) => (
  <StatusBox>
    <p>This web tab is not loaded.</p>
    <button type="button" onClick={onLoad} className={ACTION}>{host ? `Load ${host}` : "Load the page"}</button>
  </StatusBox>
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
