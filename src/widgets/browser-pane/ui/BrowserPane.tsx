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
import React, { useEffect, useRef, useState } from "react";

import { displayHost } from "@/shared/lib/embed";
import { browserBackend, isPreviewAddress, onBrowserChord, previewName, webTabMode, type BrowserAction } from "@/shared/lib/webTab";
import { usePalette } from "@/widgets/top-bar/model/usePalette";
import { useWorkspaceLayout, webTabPageId } from "@/widgets/workspace-grid";
import { findOpenTab, type WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";
import { ensurePageFocusWatch, neighbourPageTab, recentPageTabIds } from "@/widgets/workspace-grid/model/webTabNeighbours";

import { chordAction } from "../model/browserPaneView";
import { saveDisabledReason, saveToPage } from "../model/saveToPage";
import { pageStoreSaveDeps } from "../model/saveToPageDeps";
import { useWebTab, type WebTab } from "../model/useWebTab";
import { BrowserToolbar } from "./BrowserToolbar";
import { EndedNotice, LoadPrompt, ProblemNotice } from "./BrowserStatus";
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

interface PageAreaProps { web: WebTab; tab: WorkspaceTab; mode: "desktop" | "web"; reloads: number; act: (action: BrowserAction) => void }

const PageArea: React.FC<PageAreaProps> = ({ web, tab, mode, reloads, act }) => {
  const url = web.state?.url ?? tab.url ?? "";
  const external = () => act("external");
  if (web.view === "blank") return null;
  if (web.view === "ended") return <EndedNotice />;
  if (web.view === "load") return <LoadPrompt host={displayHost(url)} onLoad={() => void web.open(url)} />;
  if (web.view === "problem" && web.state?.problem) {
    const outside = isPreviewAddress(url) ? {} : { externalLabel: mode === "desktop" ? "Open in system browser" : "Open in a new tab", onExternal: external };
    return <ProblemNotice problem={web.state.problem} {...outside} onReload={() => act("reload")} />;
  }
  if (mode === "desktop") return <NativePageSlot tabId={tab.tabId} title={web.state?.title ?? tab.title ?? ""} backend={browserBackend()} />;
  return <WebPageFrame key={`${url}#${reloads}`} url={url} title={web.state?.title ?? tab.title ?? "Web tab"} onExternal={external} />;
};

/** Caveat: a preview runs as an opaque origin, like file:// (ADR 0112 LP23). A page that uses
 *  localStorage, fetches local JSON or loads module scripts breaks, and nothing here can tell it
 *  apart from a broken page; the page still reaches the public internet, so its author can learn
 *  it was opened. The line below says so to the person, every time. */
const PREVIEW_LINE = "This preview runs as an opaque origin, like file://, so pages that use localStorage, fetch local JSON or load module scripts break. The page can reach the public internet as any browser page can, and can tell its author that it was opened.";

export const BrowserPane: React.FC<BrowserPaneProps> = ({ tab }) => {
  const [mode] = useState(() => webTabMode());
  const web = useWebTab(tab);
  const [reloads, setReloads] = useState(0);
  const addressRef = useRef<HTMLInputElement>(null);
  useChords(tab.tabId, addressRef);
  const target = useSaveTarget(tab.tabId);
  const address = web.state?.url ?? tab.url ?? "";
  const preview = isPreviewAddress(address);
  const save = () => { if (target) saveToPage({ pageId: target.pageId, title: target.title ?? "" }, { url: address, title: web.state?.title || tab.title || "" }, pageStoreSaveDeps()); };
  useEffect(() => { if (web.wantsAddress) addressRef.current?.focus(); }, [web.wantsAddress]);
  const act = (action: BrowserAction) => {
    if (action === "reload") setReloads((count) => count + 1);
    browserBackend().act(tab.tabId, action);
  };
  return (
    <div className="flex h-full flex-col bg-[var(--osio-bg-page)]">
      <BrowserToolbar mode={mode} state={web.state} address={preview ? previewName(address) : address} addressRef={addressRef} onSubmit={web.open} onAct={act} saveBlocked={saveDisabledReason(target, address)} onSave={save} preview={preview} />
      {web.refusal ? <p role="alert" className="px-3 py-1 text-xs text-[var(--osio-danger)]">{web.refusal}</p> : null}
      {preview ? <p className="px-3 py-1 text-xs text-[var(--osio-fg-subtle)]">{PREVIEW_LINE}</p> : null}
      {mode === "web" ? <p className="px-3 py-1 text-xs text-[var(--osio-fg-subtle)]">Sites that refuse to be embedded open in a new tab.</p> : null}
      <div className="min-h-0 flex-1"><PageArea web={web} tab={tab} mode={mode} reloads={reloads} act={act} /></div>
    </div>
  );
};
