/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherSync.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher prefs sync (H5), over a port so it runs without a browser. The account
// copy joins this device's copy and the union goes back up; this device's entry wins a
// key clash. Nothing here ever clears local storage (ruling HC41): an unavailable or
// failing server leaves the local copy exactly as it was.

import { mergeLauncherPrefs, normaliseLauncherPrefs, type LauncherPrefs } from "./launcherPrefs";

export interface LauncherSyncPort {
  readLocal: () => unknown;
  writeLocal: (prefs: LauncherPrefs) => void;
  /** The account copy, or null when the bridge does not serve it. */
  fetchServer: () => Promise<Record<string, unknown> | null>;
  patchServer: (patch: Record<string, unknown>) => Promise<unknown>;
  notify: (notices: readonly string[]) => void;
  /** Adds the account's workflows this device lacks; the store checks every step (HC38). */
  mergeAutomations: (raw: unknown) => void;
  localAutomations: () => readonly unknown[];
}

const MAX_AUTOMATIONS = 64;
const warnNotUpdated = () => console.warn("[launcher] account copy not updated");

// A patch of its own: a bridge that predates the key refuses the whole patch, and the lists
// must still be saved.
async function patchEngine(port: LauncherSyncPort, prefs: LauncherPrefs): Promise<void> {
  if (prefs.searchEngine !== undefined) await port.patchServer({ searchEngine: prefs.searchEngine }).catch(warnNotUpdated);
}

const sameJson = (left: unknown, right: unknown): boolean => JSON.stringify(left) === JSON.stringify(right);

function checked(raw: unknown, port: LauncherSyncPort): LauncherPrefs {
  const { prefs, notices } = normaliseLauncherPrefs(raw);
  if (notices.length > 0) port.notify(notices);
  return prefs;
}

/** An automation as the bridge stores it; a blank name would be refused, so it gets one. */
function wireAutomation(raw: unknown): Record<string, unknown> {
  const entry = raw as { id: string; name?: string; enabled?: boolean; trigger: { type: string; combo: string; when: string }; actions: Array<{ type: string; commandId: string }> };
  return {
    id: entry.id,
    name: (entry.name?.trim() || "Shortcut").slice(0, 80),
    enabled: entry.enabled === true,
    trigger: { type: entry.trigger.type, combo: entry.trigger.combo, when: entry.trigger.when },
    actions: entry.actions.map((action) => ({ type: action.type, commandId: action.commandId })),
  };
}

async function fetchOrNull(port: LauncherSyncPort): Promise<Record<string, unknown> | null> {
  try {
    return await port.fetchServer();
  } catch {
    return null;
  }
}

/** The merged prefs; the server gets only the lists that differ from its copy. */
export async function syncLauncherPrefs(port: LauncherSyncPort): Promise<LauncherPrefs> {
  const local = checked(port.readLocal(), port);
  const server = await fetchOrNull(port);
  if (!server) return local;
  const serverPrefs = checked(server, port);
  // BD9: a custom engine that lands here from the account copy is not used until this device's
  // owner has seen its host once; the web search row asks first (searchEngineChoice.ts).
  const merged = mergeLauncherPrefs(local, serverPrefs);
  port.writeLocal(merged);
  port.mergeAutomations(server.automations);
  const automations = port.localAutomations().slice(0, MAX_AUTOMATIONS).map(wireAutomation);
  const patch: Record<string, unknown> = {};
  if (!sameJson(merged.aliases, serverPrefs.aliases)) patch.aliases = merged.aliases;
  if (!sameJson(merged.quicklinks, serverPrefs.quicklinks)) patch.quicklinks = merged.quicklinks;
  if (!sameJson(automations, server.automations ?? [])) patch.automations = automations;
  if (Object.keys(patch).length > 0) await port.patchServer(patch).catch(warnNotUpdated);
  if (merged.searchEngine !== serverPrefs.searchEngine) await patchEngine(port, merged);
  return merged;
}

/** Local first, so a refused server write loses nothing. */
export async function saveLauncherPrefs(port: LauncherSyncPort, prefs: LauncherPrefs): Promise<void> {
  port.writeLocal(prefs);
  await port.patchServer({ aliases: prefs.aliases, quicklinks: prefs.quicklinks }).catch(warnNotUpdated);
  await patchEngine(port, prefs);
}
