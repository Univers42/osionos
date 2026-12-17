/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useWebTab.ts                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// One web tab's live state: the backend's last report for it, the first-mount intent, and
// the tab's stored url and title kept in step so a restart restores where the page went.
import { useCallback, useEffect, useState } from "react";

import { browserBackend, forgetWebTabIntent, isSearchIntent, lastBrowserState, normalizeBrowserUrl, typedSearchTemplate, webTabIntent, type BrowserBackend, type BrowserState, type OpenResult } from "@/shared/lib/webTab";
import { ensureClosedWebTabWatch, useWorkspaceLayout, webTabPageId } from "@/widgets/workspace-grid";

import { openRefusalMessage, paneView, startWebTab, storedTabPatch, type PaneView, type WebTabRef } from "./browserPaneView";

export interface WebTab {
  state: BrowserState | null;
  view: PaneView;
  /** The one-line reason the last address was refused, null when it was not. */
  refusal: string | null;
  /** Whether the address field takes focus on mount (an empty tab opened this session). */
  wantsAddress: boolean;
  open: (text: string) => Promise<boolean>;
}

function useBackendState(backend: BrowserBackend, tabId: string): BrowserState | null {
  const [state, setState] = useState<BrowserState | null>(() => lastBrowserState(tabId));
  useEffect(() => backend.onState((next) => { if (next.tabId === tabId) setState(next); }), [backend, tabId]);
  return state;
}

function useStoredInStep(tab: WebTabRef & { title?: string; homeOrigin?: string }, state: BrowserState | null): void {
  useEffect(() => {
    const patch = storedTabPatch({ tabId: tab.tabId, url: tab.url, title: tab.title, homeOrigin: tab.homeOrigin }, state);
    if (patch) useWorkspaceLayout.getState().updateTabsForPage(webTabPageId(tab.tabId), patch);
  }, [state, tab.tabId, tab.url, tab.title, tab.homeOrigin]);
}

/** The address field: an address opens, words search with the chosen engine. */
function openTyped(backend: BrowserBackend, tabId: string, text: string): Promise<OpenResult> {
  const url = normalizeBrowserUrl(text);
  return url ? backend.open(tabId, url) : backend.search(tabId, typedSearchTemplate(), text.trim());
}

export function useWebTab(tab: WebTabRef & { title?: string; homeOrigin?: string }, backend: BrowserBackend = browserBackend()): WebTab {
  const state = useBackendState(backend, tab.tabId);
  const [intent] = useState(() => webTabIntent(tab.tabId));
  const [requested, setRequested] = useState(() => ((intent === "load" || intent === "preview" || intent === "live-preview") && Boolean(tab.url || tab.appId)) || isSearchIntent(intent));
  const [refusal, setRefusal] = useState<string | null>(null);
  const wantsAddress = intent === "address";
  // The address at first mount: a later change is the page navigating, not a reason to open.
  const [startUrl] = useState(tab.url);
  useStoredInStep(tab, state);
  const settle = useCallback((result: OpenResult) => {
    const message = openRefusalMessage(result);
    // An ended preview is told by the ended view itself, not again as a refusal line.
    setRefusal(!result.ok && result.reason === "ended" ? null : message);
    if (message) setRequested(false);
    return message === null;
  }, []);
  const open = useCallback(async (text: string) => {
    setRequested(true);
    return settle(await (tab.appId ? backend.openApp(tab.tabId, tab.appId) : openTyped(backend, tab.tabId, text)));
  }, [backend, tab.tabId, tab.appId, settle]);
  // The intent is read again here, not taken from state: it is forgotten on the first run, so a
  // second mount of the same tab (StrictMode, a pane remount) does not open the page twice.
  useEffect(() => {
    ensureClosedWebTabWatch();
    void startWebTab(backend, { tabId: tab.tabId, url: startUrl, appId: tab.appId }, webTabIntent(tab.tabId))?.then(settle);
    forgetWebTabIntent(tab.tabId);
  }, [backend, tab.tabId, tab.appId, startUrl, settle]);
  return { state, view: paneView({ state, url: tab.url, requested }), refusal, wantsAddress, open };
}
