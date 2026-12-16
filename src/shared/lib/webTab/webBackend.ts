/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   webBackend.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The web tab in a plain browser: an iframe, so the backend only decides what the frame may
// show. It keeps no history (back and forward stay off) and never reports loading: the frame
// itself watches its load event.
import { displayHost, frameableEmbedUrl } from "@/shared/lib/embed";
import type { BrowserBackend, BrowserProblem, BrowserState } from "./browserBackend";
import { readAddress } from "./browserUrl";
import { fillSearchTemplate } from "./searchTemplate";

export interface WebBackendDeps {
  forbiddenOrigins: readonly string[];
  appProtocol: string;
  openWindow: (url: string, target: string, features: string) => unknown;
}

function problemFor(url: string, deps: WebBackendDeps): BrowserProblem | null {
  if (frameableEmbedUrl(url, deps.forbiddenOrigins) === "") return { kind: "blocked", detail: "own-origin" };
  // A browser refuses an http frame inside an https page; the new tab is the only way in.
  if (deps.appProtocol === "https:" && url.startsWith("http:")) return { kind: "blocked", detail: "mixed-content" };
  return null;
}

function stateFor(tabId: string, url: string, deps: WebBackendDeps): BrowserState {
  const problem = problemFor(url, deps);
  return { tabId, url, title: displayHost(url), canGoBack: false, canGoForward: false, loading: false, live: problem === null, problem };
}

/** A search as an open of the filled template; the open still checks the address. */
export function searchByOpen(open: BrowserBackend["open"]): BrowserBackend["search"] {
  return async (tabId, template, query) => {
    const url = fillSearchTemplate(template, query);
    return url === null ? { ok: false, reason: "refused-template" } : open(tabId, url);
  };
}

export function createWebBackend(deps: WebBackendDeps): BrowserBackend {
  const urls = new Map<string, string>();
  const listeners = new Set<(state: BrowserState) => void>();
  const emit = (tabId: string) => {
    const url = urls.get(tabId);
    if (url === undefined) return;
    const state = stateFor(tabId, url, deps);
    for (const listener of listeners) listener(state);
  };
  const open: BrowserBackend["open"] = async (tabId, text) => {
    const reading = readAddress(text);
    if ("reason" in reading) return { ok: false, reason: reading.reason };
    urls.set(tabId, reading.url);
    emit(tabId);
    return { ok: true, url: reading.url };
  };
  return {
    open,
    search: searchByOpen(open),
    // Only main mints a preview's token (ADR 0112), so a plain browser has none to show.
    openPreview: async () => ({ ok: false, reason: "off" }),
    // An app's own view is the desktop's; in a plain browser an app opens in a tab of the browser.
    openApp: async () => ({ ok: false, reason: "off" }),
    place: () => undefined,
    act: (tabId, action) => {
      const url = urls.get(tabId);
      if (url === undefined) return;
      if (action === "external") deps.openWindow(url, "_blank", "noopener");
      else if (action === "reload") emit(tabId);
    },
    close: (tabId) => {
      urls.delete(tabId);
    },
    onState: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
