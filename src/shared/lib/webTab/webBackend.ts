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

export function createWebBackend(deps: WebBackendDeps): BrowserBackend {
  const urls = new Map<string, string>();
  const listeners = new Set<(state: BrowserState) => void>();
  const emit = (tabId: string) => {
    const url = urls.get(tabId);
    if (url === undefined) return;
    const state = stateFor(tabId, url, deps);
    for (const listener of listeners) listener(state);
  };
  return {
    open: async (tabId, text) => {
      const reading = readAddress(text);
      if ("reason" in reading) return { ok: false, reason: reading.reason };
      urls.set(tabId, reading.url);
      emit(tabId);
      return { ok: true, url: reading.url };
    },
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
