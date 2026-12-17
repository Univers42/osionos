/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   BrowserPane.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The web tab (ADR 0111): a toolbar over the page, which is the desktop's native view placed
// over a slot, or a sandboxed iframe in a plain browser.
import React, { useCallback, useEffect, useRef, useState } from "react";

import { displayHost } from "@/shared/lib/embed";
import { browserBackend, isPreviewAddress, onBrowserChord, previewName, useAppSnapshot, webTabMode, type BrowserAction } from "@/shared/lib/webTab";
import { usePalette } from "@/widgets/top-bar/model/usePalette";
import { useWorkspaceLayout, webTabPageId } from "@/widgets/workspace-grid";
import { findOpenTab, type WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";
import { ensurePageFocusWatch, neighbourPageTab, recentPageTabIds } from "@/widgets/workspace-grid/model/webTabNeighbours";

import { appChromeLabel, chordAction } from "../model/browserPaneView";
import { saveDisabledReason, saveToPage } from "../model/saveToPage";
import { pageStoreSaveDeps } from "../model/saveToPageDeps";
import { useAutoReload } from "../model/useAutoReload";
import { useWebTab, type WebTab } from "../model/useWebTab";
import { BrowserToolbar } from "./BrowserToolbar";
import { DiscardedApp, EndedNotice, InsideAppNotice, LoadPrompt, IsolationNotice, ProblemNotice, ReturningNotice } from "./BrowserStatus";
import { NativePageSlot } from "./NativePageSlot";
import { WebPageFrame } from "./WebPageFrame";

export interface BrowserPaneProps {
  tab: WorkspaceTab;
}

// The pane is looked up when the chord fires, not captured: a tab dragged to another pane keeps
// closing from where it is now.
function closeWebTab(tabId: string): void {
  const layout = useWorkspaceLayout.getState();
  const open = findOpenTab(layout.root, webTabPageId(tabId));
  if (open) layout.closeTab(open.paneId, tabId);
}

function useChords(tabId: string, address: React.RefObject<HTMLInputElement | null>): void {
  useEffect(() => onBrowserChord((event) => {
    if (event.tabId !== tabId) return;
    const action = chordAction(event.chord);
    if (action === "address") {
      address.current?.focus();
      address.current?.select();
    }
    if (action === "close") closeWebTab(tabId);
    if (action === "launcher") usePalette.getState().openSearch();
  }), [tabId, address]);
}

// Read on every layout change: the page beside moves as panes are focused, split and closed.
function useSaveTarget(tabId: string): WorkspaceTab | null {
  useEffect(() => ensurePageFocusWatch(), []);
  const root = useWorkspaceLayout((state) => state.root);
  useWorkspaceLayout((state) => state.activePaneId);
  const paneId = findOpenTab(root, webTabPageId(tabId))?.paneId;
  return paneId ? neighbourPageTab(root, paneId, recentPageTabIds()) : null;
}

interface PageAreaProps { web: WebTab; tab: WorkspaceTab; mode: "desktop" | "web"; reloads: number; returning: boolean; act: (action: BrowserAction) => void }

const PageArea: React.FC<PageAreaProps> = ({ web, tab, mode, reloads, returning, act }) => {
  const url = web.state?.url ?? tab.url ?? "";
  const external = () => act("external");
  // Only an app's tab is ever pictured, so every other tab reads null here.
  const picture = useAppSnapshot(tab.tabId);
  const { open } = web;
  const reopen = useCallback(() => { void open(url); }, [open, url]);
  if (web.view === "blank") return null;
  if (web.view === "ended") return <EndedNotice />;
  // An app that ran in this session and was discarded comes back by being looked at; a tab
  // restored from storage waits for a click, so nothing is asked of any address at launch (AO24).
  if (web.view === "load" && tab.appId && web.state && !web.refusal) return <DiscardedApp title={tab.title ?? "the app"} picture={picture} onSeen={reopen} />;
  // WR-5: a return that main refused (web.refusal) falls back to the button.
  if (web.view === "load" && returning && !web.refusal) return <ReturningNotice host={displayHost(url)} />;
  if (web.view === "load") return <LoadPrompt host={displayHost(url)} onLoad={reopen} />;
  if (web.view === "problem" && web.state?.problem) {
    const outside = isPreviewAddress(url) ? {} : { externalLabel: mode === "desktop" ? "Open in system browser" : "Open in a new tab", onExternal: external };
    return <ProblemNotice problem={web.state.problem} {...outside} onReload={() => act("reload")} />;
  }
  if (mode === "desktop") return <NativePageSlot tabId={tab.tabId} title={web.state?.title ?? tab.title ?? ""} backend={browserBackend()} picture={picture} />;
  return <WebPageFrame key={`${url}#${reloads}`} url={url} title={web.state?.title ?? tab.title ?? "Web tab"} onExternal={external} />;
};

export const BrowserPane: React.FC<BrowserPaneProps> = ({ tab }) => {
  const [mode] = useState(() => webTabMode());
  const web = useWebTab(tab);
  // An app's tab has its own return (DiscardedApp, ruling apps-os AO28): only a web tab is fed here.
  const returning = useAutoReload({ tabId: tab.tabId, state: tab.appId ? null : web.state, open: web.open, backend: browserBackend() });
  const [reloads, setReloads] = useState(0);
  const addressRef = useRef<HTMLInputElement>(null);
  useChords(tab.tabId, addressRef);
  const target = useSaveTarget(tab.tabId);
  const address = web.state?.url ?? tab.url ?? "";
  const preview = isPreviewAddress(address);
  // The field shows a name or a preview's file name; the address itself still goes to save.
  const shown = tab.homeOrigin ? appChromeLabel(address, tab.homeOrigin, tab.title ?? "") : preview ? previewName(address) : address;
  const save = () => { if (target) saveToPage({ pageId: target.pageId, title: target.title ?? "" }, { url: address, title: web.state?.title || tab.title || "" }, pageStoreSaveDeps()); };
  useEffect(() => { if (web.wantsAddress) addressRef.current?.focus(); }, [web.wantsAddress]);
  const act = (action: BrowserAction) => {
    if (action === "reload") setReloads((count) => count + 1);
    browserBackend().act(tab.tabId, action);
  };
  return (
    <div className="flex h-full flex-col bg-[var(--osio-bg-page)]">
      <BrowserToolbar mode={mode} state={web.state} address={shown} addressRef={addressRef} onSubmit={web.open} onAct={act} fixed={Boolean(tab.appId)} saveBlocked={saveDisabledReason(target, address)} onSave={save} preview={preview} />
      {web.refusal ? <p role="alert" className="px-3 py-1 text-xs text-[var(--osio-danger)]">{web.refusal}</p> : null}
      <IsolationNotice url={address} />
      {tab.homeOrigin ? <InsideAppNotice /> : null}
      {mode === "web" ? <p className="px-3 py-1 text-xs text-[var(--osio-fg-subtle)]">Sites that refuse to be embedded open in a new tab.</p> : null}
      <div className="min-h-0 flex-1"><PageArea web={web} tab={tab} mode={mode} reloads={reloads} returning={returning} act={act} /></div>
    </div>
  );
};
