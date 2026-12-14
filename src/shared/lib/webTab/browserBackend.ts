/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   browserBackend.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The web tab's one seam (ADR 0109): the desktop shows the page in a native view over the
// pane's placeholder, a plain browser in an iframe. The pane talks to this interface only, so
// it never asks which one it got beyond the mode it labels.
import type { ViewRect } from "@/shared/lib/dom/nativeViewSlot";
import { appForbiddenOrigins } from "@/shared/lib/embed";
import type { AddressRefusal } from "./browserUrl";
import { createWebBackend } from "./webBackend";

export type BrowserAction = "back" | "forward" | "reload" | "stop" | "external" | "focus";
export type OpenResult = { ok: true; url: string } | { ok: false; reason: AddressRefusal | "off" };
export type ProblemKind = "certificate" | "blocked" | "failed" | "crashed";
export interface BrowserProblem { kind: ProblemKind; detail: string }

export interface BrowserState {
  tabId: string;
  url: string;
  title: string;
  canGoBack: boolean;
  canGoForward: boolean;
  loading: boolean;
  live: boolean;
  problem: BrowserProblem | null;
}

export interface BrowserBackend {
  open(tabId: string, text: string): Promise<OpenResult>;
  place(tabId: string, rect: ViewRect | null): void;
  act(tabId: string, action: BrowserAction): void;
  close(tabId: string): void;
  onState(listener: (state: BrowserState) => void): () => void;
}

export type BrowserChord = "address" | "launcher" | "close-tab";
export interface ChordEvent { tabId: string; chord: string }

/** `window.osionosDesktop.browser`, absent when the desktop has the web tab off. */
export interface DesktopBrowserBridge extends BrowserBackend {
  onChord(listener: (event: ChordEvent) => void): () => void;
}

type BridgeScope = { osionosDesktop?: { browser?: DesktopBrowserBridge } };

export function desktopBrowserBridge(scope: BridgeScope = globalThis as BridgeScope): DesktopBrowserBridge | null {
  return scope.osionosDesktop?.browser ?? null;
}

export function webTabMode(scope?: BridgeScope): "desktop" | "web" {
  return desktopBrowserBridge(scope) ? "desktop" : "web";
}

function desktopBackend(bridge: DesktopBrowserBridge): BrowserBackend {
  return {
    open: (tabId, text) => bridge.open(tabId, text),
    place: (tabId, rect) => bridge.place(tabId, rect),
    act: (tabId, action) => bridge.act(tabId, action),
    close: (tabId) => bridge.close(tabId),
    onState: (listener) => bridge.onState(listener),
  };
}

export function chooseBrowserBackend(scope?: BridgeScope): BrowserBackend {
  const bridge = desktopBrowserBridge(scope);
  if (bridge) return desktopBackend(bridge);
  return createWebBackend({
    forbiddenOrigins: appForbiddenOrigins(),
    appProtocol: globalThis.location?.protocol ?? "https:",
    openWindow: (url, target, features) => globalThis.open?.(url, target, features),
  });
}

// One per page: the iframe backend keeps each tab's address, so every pane must share it.
let sharedBackend: BrowserBackend | null = null;

export function browserBackend(): BrowserBackend {
  sharedBackend ??= chooseBrowserBackend();
  return sharedBackend;
}

/** The desktop's chords while a web view has focus; a plain browser has none. */
export function onBrowserChord(listener: (event: ChordEvent) => void): () => void {
  return desktopBrowserBridge()?.onChord(listener) ?? (() => undefined);
}
