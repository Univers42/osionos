/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   desktopUpdate.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The desktop shell's updater, as the Update button sees it (asap ADR, devil ruling 2026-12-17).
 * The shell picks the version, asks in its own box, verifies who built the release, installs it
 * and restarts; the page only asks and reports. Absent on the web and in shells older than it.
 */

export interface UpdateState {
  supported: boolean;
  current?: string;
  latest?: string;
  available?: boolean;
  reason?: string;
  error?: string;
}

export interface InstallAnswer {
  ok: boolean;
  cancelled?: boolean;
  error?: string;
}

export interface UpdateProgress {
  phase: string;
  percent: number | null;
}

export interface DesktopUpdater {
  check: () => Promise<UpdateState>;
  install: (version: string) => Promise<InstallAnswer>;
  onProgress: (listener: (progress: UpdateProgress) => void) => () => void;
}

export interface UpdateNotice {
  kind: "success" | "error" | "info";
  title: string;
  description?: string;
}

export function desktopUpdater(): DesktopUpdater | null {
  return (globalThis as unknown as { osionosDesktop?: { update?: DesktopUpdater } }).osionosDesktop?.update ?? null;
}

/** What the button says after a check; null when there is a newer release to install. */
export function checkNotice(state: UpdateState): UpdateNotice | null {
  if (!state.supported) return { kind: "info", title: "This copy cannot update itself", description: state.reason };
  if (state.error) return { kind: "error", title: "Could not check for updates", description: state.error };
  if (!state.available || !state.latest) return { kind: "success", title: state.current ? `ASAP Local ${state.current} is up to date` : "ASAP Local is up to date" };
  return null;
}

/** What the button says once the shell answered the install; null when the user cancelled. */
export function installNotice(answer: InstallAnswer, version: string): UpdateNotice | null {
  if (answer.cancelled) return null;
  if (!answer.ok) return { kind: "error", title: "The update did not install", description: answer.error };
  return { kind: "info", title: `Restarting into ASAP Local ${version}…` };
}

/** The button's label while an update runs. */
export function progressLabel(progress: UpdateProgress | null): string {
  if (!progress) return "Update";
  if (progress.phase === "download") return progress.percent === null ? "Downloading…" : `Updating ${progress.percent}%`;
  return "Installing…";
}
