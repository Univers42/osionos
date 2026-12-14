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

import type { BrowserProblem } from "@/shared/lib/webTab";

import { problemMessage } from "../model/browserPaneView";
import { TOOL_BUTTON } from "./BrowserToolbar";

const ACTION = `${TOOL_BUTTON} border border-[var(--osio-border-default)] px-3 text-sm`;

const StatusBox: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div role="status" className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-[var(--osio-fg-muted)]">{children}</div>
);

/** A web tab restored from storage, or one whose view the desktop closed to save memory
 *  (ADR 0110 BD14, WM2, WM3): nothing loads until this is pressed. */
export const LoadPrompt: React.FC<{ host: string; onLoad: () => void }> = ({ host, onLoad }) => (
  <StatusBox>
    <p>This web tab is not loaded.</p>
    <button type="button" onClick={onLoad} className={ACTION}>{host ? `Load ${host}` : "Load the page"}</button>
  </StatusBox>
);

export interface ProblemNoticeProps {
  problem: BrowserProblem;
  externalLabel: string;
  onExternal: () => void;
  onReload: () => void;
}

export const ProblemNotice: React.FC<ProblemNoticeProps> = ({ problem, externalLabel, onExternal, onReload }) => (
  <StatusBox>
    <p>{problemMessage(problem)}</p>
    <div className="flex gap-2">
      {problem.kind === "crashed" ? <button type="button" onClick={onReload} className={ACTION}>Reload</button> : null}
      <button type="button" onClick={onExternal} className={ACTION}>{externalLabel}</button>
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
