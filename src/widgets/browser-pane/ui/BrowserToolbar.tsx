/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   BrowserToolbar.tsx                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { ArrowLeft, ArrowRight, BookmarkPlus, ExternalLink, RotateCw, X } from "lucide-react";
import React, { useState } from "react";

import type { BrowserAction, BrowserState } from "@/shared/lib/webTab";

export const TOOL_BUTTON = "inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-[var(--osio-radius-sm)] px-1.5 text-[var(--osio-fg-muted)] hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-focus-ring-color)] disabled:opacity-40 disabled:hover:bg-transparent";

export interface BrowserToolbarProps {
  mode: "desktop" | "web";
  state: BrowserState | null;
  /** The address shown while the field is not being edited. */
  address: string;
  addressRef: React.Ref<HTMLInputElement>;
  onSubmit: (text: string) => Promise<boolean>;
  onAct: (action: BrowserAction) => void;
  /** Why "Save to page" is off, null when it is on. */
  saveBlocked: string | null;
  onSave: () => void;
  /** A local preview (ADR 0112): the field names the file and does not navigate, and its token URL
   *  never goes to a system browser, where it means nothing. */
  preview?: boolean;
  /** One of the owner's apps: the field says where the app is and takes no address, since an app
   *  opens at its recorded address only. */
  fixed?: boolean;
}

const ToolButton: React.FC<{ label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }> = ({ label, disabled = false, onClick, children }) => (
  <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className={TOOL_BUTTON}>{children}</button>
);

const AddressField: React.FC<Pick<BrowserToolbarProps, "address" | "addressRef" | "onSubmit" | "preview" | "fixed">> = ({ address, addressRef, onSubmit, preview = false, fixed = false }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const readOnly = preview || fixed;
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (readOnly) return;
    void onSubmit(draft ?? address).then((opened) => { if (opened) setDraft(null); });
  };
  return (
    <form role="search" aria-label="Web tab address" onSubmit={submit} className="min-w-0 flex-1">
      <input ref={addressRef} value={draft ?? address} readOnly={readOnly} onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Escape") setDraft(null); }}
        name="web-address" aria-label="Web address" placeholder="Type a web address or search" type="text" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
        className="h-7 w-full rounded-[var(--osio-radius-sm)] border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] px-2 text-sm text-[var(--osio-fg-default)] placeholder:text-[var(--osio-fg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-focus-ring-color)]" />
    </form>
  );
};

// aria-disabled, not disabled: a disabled button shows no tooltip and takes no focus, and the
// tooltip is what says why there is nothing to save to.
const SaveButton: React.FC<Pick<BrowserToolbarProps, "saveBlocked" | "onSave">> = ({ saveBlocked, onSave }) => (
  <button type="button" aria-label="Save to page" title={saveBlocked ?? "Save to page"} aria-disabled={saveBlocked !== null}
    onClick={saveBlocked === null ? onSave : undefined} className={`${TOOL_BUTTON} aria-disabled:opacity-40 aria-disabled:hover:bg-transparent`}>
    <BookmarkPlus size={16} aria-hidden />
  </button>
);

/** Back and forward stay disabled on the web: a sandboxed iframe's history is not the app's to read. */
export const BrowserToolbar: React.FC<BrowserToolbarProps> = ({ mode, state, address, addressRef, onSubmit, onAct, saveBlocked, onSave, preview = false, fixed = false }) => {
  const desktop = mode === "desktop";
  const loading = state?.loading ?? false;
  const externalLabel = desktop ? "Open in system browser" : "Open in a new tab";
  return (
    <div className="flex items-center gap-1 border-b border-[var(--osio-border-default)] px-2 py-1">
      <ToolButton label="Back" disabled={!desktop || !state?.canGoBack} onClick={() => onAct("back")}><ArrowLeft size={16} aria-hidden /></ToolButton>
      <ToolButton label="Forward" disabled={!desktop || !state?.canGoForward} onClick={() => onAct("forward")}><ArrowRight size={16} aria-hidden /></ToolButton>
      <ToolButton label={loading ? "Stop" : "Reload"} disabled={state === null} onClick={() => onAct(loading ? "stop" : "reload")}>
        {loading ? <X size={16} aria-hidden /> : <RotateCw size={16} aria-hidden />}
      </ToolButton>
      <AddressField address={address} addressRef={addressRef} onSubmit={onSubmit} preview={preview} fixed={fixed} />
      <SaveButton saveBlocked={saveBlocked} onSave={onSave} />
      {preview ? null : <ToolButton label={externalLabel} disabled={state === null} onClick={() => onAct("external")}><ExternalLink size={16} aria-hidden /></ToolButton>}
    </div>
  );
};
