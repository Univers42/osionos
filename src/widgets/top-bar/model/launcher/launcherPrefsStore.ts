/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherPrefsStore.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The browser half of the launcher prefs (H5): local storage per account plus the
// bridge's `launcher` section. Loaded with the launcher, never with the entry. One
// sync runs per launcher open; every source that asks while it runs shares it.

import { useAutomationStore } from "@/features/automations/model/useAutomationStore";
import { getCurrentPageAccessContext } from "@/shared/lib/auth/pageAccess";
import { allowSearchTemplate, chooseSearchEngine, isFixedSearchEngine, searchEngineHost, webTabMode } from "@/shared/lib/webTab";
import { noticingWriter } from "@/shared/lib/storage-full/noticingWrite";
import { trySettingsGet, trySettingsPatch } from "@/store/settings/settingsStoreUtils";
import { openWebTab } from "@/widgets/workspace-grid/model/webTabActions";
import { useToastStore } from "@osionos/ui/primitives/useToastStore";

import type { PaletteCommand } from "../commands";
import { mergeLauncherChange, type LauncherChange } from "./launcherChange";
import { EMPTY_LAUNCHER_PREFS, normaliseLauncherPrefs, type LauncherAlias, type LauncherPrefs } from "./launcherPrefs";
import * as sync from "./launcherSync";
import { openQuicklinkIn, quicklinkUrl } from "./quicklinks";

const PATH = "/api/account/launcher-settings";
const writePrefs = noticingWriter("Launcher aliases and quicklinks");

function port(userId: string): sync.LauncherSyncPort {
  const key = `osionos:launcher:prefs:${userId}`;
  return {
    readLocal: () => {
      try {
        return JSON.parse(localStorage.getItem(key) ?? "null") as unknown;
      } catch {
        return null;
      }
    },
    writeLocal: (prefs) => { writePrefs(key, JSON.stringify(prefs)); },
    fetchServer: () => trySettingsGet<Record<string, unknown>>(PATH),
    patchServer: (patch) => trySettingsPatch(PATH, patch),
    notify: (notices) => useToastStore.getState().push({ kind: "warning", title: "Some launcher entries were skipped", description: notices.join(" ") }),
    mergeAutomations: (raw) => useAutomationStore.getState().mergeCustom(raw),
    localAutomations: () => useAutomationStore.getState().custom,
  };
}

let running: Promise<LauncherPrefs> | null = null;

/** This account's prefs, synced once per launcher open; none when signed out.
 *  Caveat: the web search engine is taken from them here, so until the launcher first loads its
 *  prefs in a session (or when signed out) web searches use the default engine. */
export function launcherPrefs(): Promise<LauncherPrefs> {
  const userId = getCurrentPageAccessContext()?.userId;
  if (!userId) {
    chooseSearchEngine(undefined);
    return Promise.resolve(EMPTY_LAUNCHER_PREFS);
  }
  running ??= sync.syncLauncherPrefs(port(userId)).then((prefs) => {
    chooseSearchEngine(prefs.searchEngine, userId);
    return prefs;
  }).finally(() => {
    running = null;
  });
  return running;
}

export function saveLauncherPrefs(prefs: LauncherPrefs): Promise<void> {
  const userId = getCurrentPageAccessContext()?.userId;
  return userId ? sync.saveLauncherPrefs(port(userId), prefs) : Promise.resolve();
}

/** Makes `template` this account's web search engine and returns the line to announce. A custom
 *  one is allowed on this device as well (BD9): its owner has just typed its host here. */
export async function saveSearchEngine(template: string): Promise<{ saved: boolean; line: string }> {
  if (!getCurrentPageAccessContext()?.userId) return { saved: false, line: "Sign in to choose a web search engine." };
  const prefs = await launcherPrefs();
  chooseSearchEngine(template);
  if (!isFixedSearchEngine(template)) allowSearchTemplate(template);
  await saveLauncherPrefs({ ...prefs, searchEngine: template });
  return { saved: true, line: `Web searches now use ${searchEngineHost(template)}.` };
}

function openTemplate(template: string, query: string): void {
  const url = quicklinkUrl(template, query);
  const opened = url !== null && openQuicklinkIn(url, { mode: webTabMode(), webTab: openWebTab, open: (...args) => window.open(...args) });
  if (!opened) useToastStore.getState().push({ kind: "error", title: "This quicklink does not open an http or https page" });
}

/** The user's aliases and every quicklink keyword, for the one alias check (HC39). */
export async function launcherAliases(): Promise<LauncherAlias[]> {
  const { aliases, quicklinks } = await launcherPrefs();
  return [...aliases, ...quicklinks.map((link) => ({ alias: link.keyword, commandId: `quicklink.${link.id}` }))];
}

/** "<keyword> <text>" fills `{query}`; the row alone opens it with an empty query (HC42). */
export async function quicklinkCommands(): Promise<PaletteCommand[]> {
  const { quicklinks } = await launcherPrefs();
  return quicklinks.map((link) => ({
    id: `quicklink.${link.id}`,
    label: link.name,
    group: "Quicklinks",
    runWith: (args) => openTemplate(link.template, args),
    run: () => openTemplate(link.template, ""),
  }));
}

/** Writes a change the user confirmed on the card (HC37); the notices name what did not fit. */
export async function applyLauncherChange(change: LauncherChange): Promise<string[]> {
  const { prefs, notices } = normaliseLauncherPrefs(mergeLauncherChange(await launcherPrefs(), change));
  if (change.aliases.length > 0 || change.quicklinks.length > 0) {
    if (getCurrentPageAccessContext()?.userId) await saveLauncherPrefs(prefs);
    else notices.push("Sign in to keep aliases and quicklinks.");
  }
  for (const workflow of change.workflows) {
    if (!useAutomationStore.getState().addWorkflow(workflow.name, workflow.commandIds)) notices.push(`Workflow "${workflow.name}" was not saved.`);
  }
  return notices;
}
