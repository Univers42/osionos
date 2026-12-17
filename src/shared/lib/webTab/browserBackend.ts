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

// The web tab's one seam (ADR 0111): the desktop shows the page in a native view over the
// pane's placeholder, a plain browser in an iframe. The pane talks to this interface only, so
// it never asks which one it got beyond the mode it labels.
import type { ViewRect } from "@/shared/lib/dom/nativeViewSlot";
import { appForbiddenOrigins } from "@/shared/lib/embed";
import type { AddressRefusal } from "./browserUrl";
import { rememberingStates } from "./lastBrowserState";
import { createWebBackend, searchByOpen } from "./webBackend";

export type BrowserAction = "back" | "forward" | "reload" | "stop" | "external" | "focus";
export type OpenResult = { ok: true; url: string } | { ok: false; reason: AddressRefusal | "off" | "refused-template" | "ended" | "gone" };
export type ProblemKind = "certificate" | "blocked" | "failed" | "crashed";
/** `code` and `retryable` come from a desktop of 2026-12-16 or later: main alone judges whether a
 *  failed load may be asked again (a GET that died of the network), the page never reads `detail`. */
export interface BrowserProblem { kind: ProblemKind; detail: string; code?: number; retryable?: boolean }
/** Why main closed a tab's view, whether the view was on screen then, and which close it is. */
export interface BrowserRetired { why: "idle" | "room"; wasShown: boolean; n: number }

export interface BrowserState {
  tabId: string;
  url: string;
  title: string;
  canGoBack: boolean;
  canGoForward: boolean;
  loading: boolean;
  live: boolean;
  /** An app's page, frozen while its view is hidden (ruling apps-os AO28); absent otherwise. */
  paused?: boolean;
  problem: BrowserProblem | null;
  /** Present only while the view is closed for idleness or room (desktop of 2026-12-16 or later). */
  retired?: BrowserRetired;
}

export interface BrowserBackend {
  open(tabId: string, text: string): Promise<OpenResult>;
  /** Fills `template` (BD7) with `query` and opens the result; a template that fails BD7 is refused. */
  search(tabId: string, template: string, query: string): Promise<OpenResult>;
  /** Shows main's preview URL (ADR 0112 LP13); `ended` once main no longer holds its token (LP10).
   *  `live` asks main to reload it when the file is saved (HL4). */
  openPreview(tabId: string, url: string, options?: PreviewOptions): Promise<OpenResult>;
  /** Opens one of the owner's apps by its id, in the app's own view: main reads the address from
   *  the app's record (ruling apps-os AO35). `gone` once the app has no address left. */
  openApp(tabId: string, appId: string): Promise<OpenResult>;
  place(tabId: string, rect: ViewRect | null): void;
  act(tabId: string, action: BrowserAction): void;
  close(tabId: string): void;
  onState(listener: (state: BrowserState) => void): () => void;
}

export interface PreviewOptions { live?: boolean }
/** Main's Show Source / Reveal on a preview page: the path is relative to the tab's token folder (HL11). */
export interface PreviewFileEvent { tabId: string; rel: string; action: "source" | "reveal" }

export type BrowserChord = "address" | "launcher" | "close-tab";
export interface ChordEvent { tabId: string; chord: string }

/** `window.osionosDesktop.browser`, absent when the desktop has the web tab off. `search` is
 *  absent in a desktop build from before it, which still opens the filled address; `openPreview`
 *  is absent in one from before ADR 0112, which then previews nothing. */
export interface DesktopBrowserBridge extends Omit<BrowserBackend, "search" | "openPreview" | "openApp"> {
  search?: BrowserBackend["search"];
  openPreview?: BrowserBackend["openPreview"];
  /** Absent where the desktop keeps no apps, or in a build from before app views. */
  openApp?: BrowserBackend["openApp"];
  /** A picture of an app's page as its view hides; the message is unchecked until the store reads it. */
  onSnapshot?(listener: (message: unknown) => void): () => void;
  onChord(listener: (event: ChordEvent) => void): () => void;
  /** Absent in a desktop build from before HL11; the event is unchecked until readPreviewFileEvent. */
  onPreviewFile?(listener: (event: unknown) => void): () => void;
  /** ADR 0129: a link or a search the page menu offers; absent before it. Unchecked until readMenuOpenEvent. */
  onMenuOpen?(listener: (event: unknown) => void): () => void;
  /** Opens in `tabId` the link the page menu offered from `fromTabId`; main refuses any link it did not offer (WM1). */
  openLink?(tabId: string, fromTabId: string, url: string): Promise<OpenResult>;
}

type BridgeScope = { osionosDesktop?: { browser?: DesktopBrowserBridge } };

export function desktopBrowserBridge(scope: BridgeScope = globalThis as BridgeScope): DesktopBrowserBridge | null {
  return scope.osionosDesktop?.browser ?? null;
}

export function webTabMode(scope?: BridgeScope): "desktop" | "web" {
  return desktopBrowserBridge(scope) ? "desktop" : "web";
}

function desktopBackend(bridge: DesktopBrowserBridge): BrowserBackend {
  const open: BrowserBackend["open"] = (tabId, text) => bridge.open(tabId, text);
  const { search, openPreview, openApp } = bridge;
  return {
    open,
    search: search ? (tabId, template, query) => search(tabId, template, query) : searchByOpen(open),
    openPreview: (tabId, url, options) => {
      if (!openPreview) return Promise.resolve({ ok: false, reason: "off" });
      return options ? openPreview(tabId, url, options) : openPreview(tabId, url);
    },
    openApp: (tabId, appId) => (openApp ? openApp(tabId, appId) : Promise.resolve({ ok: false, reason: "off" })),
    place: (tabId, rect) => bridge.place(tabId, rect),
    act: (tabId, action) => bridge.act(tabId, action),
    close: (tabId) => bridge.close(tabId),
    onState: (listener) => bridge.onState(listener),
  };
}

/** Whether an app opens in a view of its own here: only a desktop that keeps apps says yes. */
export function appTabsAvailable(scope?: BridgeScope): boolean {
  return typeof desktopBrowserBridge(scope)?.openApp === "function";
}

export function chooseBrowserBackend(scope?: BridgeScope): BrowserBackend {
  const bridge = desktopBrowserBridge(scope);
  if (bridge) return rememberingStates(desktopBackend(bridge));
  return rememberingStates(createWebBackend({
    forbiddenOrigins: appForbiddenOrigins(),
    appProtocol: globalThis.location?.protocol ?? "https:",
    openWindow: (url, target, features) => globalThis.open?.(url, target, features),
  }));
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

/** Main's page menu asking for a new tab or a search; a plain browser or an older desktop sends none. */
export function onMenuOpen(listener: (event: unknown) => void): () => void {
  return desktopBrowserBridge()?.onMenuOpen?.(listener) ?? (() => undefined);
}

/** Main's file items on a preview page's menu; a plain browser or an older desktop sends none. */
export function onPreviewFile(listener: (event: unknown) => void): () => void {
  return desktopBrowserBridge()?.onPreviewFile?.(listener) ?? (() => undefined);
}
