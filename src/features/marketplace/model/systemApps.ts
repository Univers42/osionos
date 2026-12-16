/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   systemApps.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The programs on this computer, as the desktop lists them (ruling apps-os AO109–AO120): the
// page holds ids and names, never a path; it starts a program by its id and adds one only by
// asking the desktop to show its own dialog.
import { create } from "zustand";
import { useEffect, useState } from "react";

export type SystemAppKind = "bundle" | "desktop" | "shortcut" | "program";

export interface SystemApp {
  id: string;
  name: string;
  kind: SystemAppKind;
  /** `added`: on the owner's own path, through a program or a folder they added. */
  source: "system" | "added";
  hidden: boolean;
  /** An added program whose file is gone. */
  missing: boolean;
  /** Added one by one, so it leaves the path itself rather than being hidden. */
  removable: boolean;
}

export interface SystemAppsView {
  apps: SystemApp[];
  folders: Array<{ dir: string; source: "system" | "added" }>;
  /** The programs the owner added one by one, as stored (what remove takes). */
  programs: string[];
}

type Result = { ok: true } | { ok: false; reason: string };

export interface SystemAppsBridge {
  list(): Promise<SystemAppsView | null>;
  icon(id: string): Promise<string | null>;
  launch(id: string): Promise<Result>;
  hide(id: string, hidden: boolean): Promise<Result>;
  addProgram(): Promise<Result>;
  addFolder(): Promise<Result>;
  remove(entry: string): Promise<Result>;
  onChange(listener: (view: SystemAppsView) => void): () => void;
}

type Scope = { osionosDesktop?: { systemApps?: SystemAppsBridge } };
const bridgeOf = (scope: Scope = globalThis as Scope): SystemAppsBridge | null => scope.osionosDesktop?.systemApps ?? null;

export const hasSystemApps = (scope?: Scope): boolean => bridgeOf(scope) !== null;

const REFUSAL: Readonly<Record<string, string>> = {
  gone: "That program is no longer on this computer.",
  no_launcher: "This computer has no launcher to start it (gio or gtk-launch).",
  launch_failed: "That program did not start.",
  unknown: "That entry is not on your path any more.",
};
export const systemAppRefusal = (reason: string): string => REFUSAL[reason] ?? "That did not work. Try again.";

export const useSystemAppsStore = create<{ view: SystemAppsView | null; refusal: string | null }>(() => ({ view: null, refusal: null }));

const isView = (value: unknown): value is SystemAppsView => Boolean(value) && Array.isArray((value as SystemAppsView).apps) && Array.isArray((value as SystemAppsView).folders);
const show = (view: unknown) => { if (isView(view)) useSystemAppsStore.setState({ view }); };
let connected: SystemAppsBridge | null = null;

/** Reads the desktop's list (its cache answers first, a changed folder follows as a change).
 *  Safe on every mount: one subscription per bridge. False when there is no desktop. */
export function connectSystemApps(scope?: Scope): boolean {
  const bridge = bridgeOf(scope);
  if (!bridge) return false;
  if (connected !== bridge) {
    connected = bridge;
    bridge.onChange(show);
  }
  void bridge.list().then(show, () => {});
  return true;
}

/** The apps the shelf shows for a search: hidden ones left out, matched on any word's start. */
export function shownSystemApps(apps: readonly SystemApp[], query: string): SystemApp[] {
  const needle = query.trim().toLowerCase();
  return apps.filter((app) => !app.hidden && (needle === "" || app.name.toLowerCase().split(/[\s._-]+/u).some((word) => word.startsWith(needle)) || app.name.toLowerCase().startsWith(needle)));
}

const settle = async (pending: Promise<Result> | undefined): Promise<boolean> => {
  const result = await pending?.catch(() => ({ ok: false as const, reason: "failed" }));
  if (!result) return false;
  useSystemAppsStore.setState({ refusal: result.ok || result.reason === "canceled" ? null : systemAppRefusal(result.reason) });
  return result.ok;
};

export const launchSystemApp = (id: string, scope?: Scope) => settle(bridgeOf(scope)?.launch(id));
export const hideSystemApp = (id: string, hidden: boolean, scope?: Scope) => settle(bridgeOf(scope)?.hide(id, hidden));
export const addSystemProgram = (scope?: Scope) => settle(bridgeOf(scope)?.addProgram());
export const addSystemFolder = (scope?: Scope) => settle(bridgeOf(scope)?.addFolder());
export const removeFromSystemPath = (entry: string, scope?: Scope) => settle(bridgeOf(scope)?.remove(entry));

// Icons by id for this run. Caveat: unbounded, but one entry per program the owner scrolled
// past (66 on the Linux test machine, a few KB each), and the desktop keeps the real cache on disk.
const icons = new Map<string, Promise<string | null>>();

/** A tile's icon, asked for once per run when the tile first draws; null until then or with none. */
export function useSystemAppIcon(id: string, scope?: Scope): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const bridge = bridgeOf(scope);
    if (!bridge) return undefined;
    let live = true;
    let pending = icons.get(id);
    if (!pending) {
      pending = bridge.icon(id).catch(() => null);
      icons.set(id, pending);
    }
    void pending.then((value) => { if (live) setUrl(typeof value === "string" && value.startsWith("data:image/") ? value : null); });
    return () => { live = false; };
  }, [id, scope]);
  return url;
}
