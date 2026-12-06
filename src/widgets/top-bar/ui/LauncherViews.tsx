/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LauncherViews.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The form views of the launcher's view stack (L4): Rename, Create page, Quick
// capture, Preview and Quick AI render in the bar in place of the list. Loaded with
// the list chunk, Quick AI in its own, never in the entry (LC1). Esc and the back
// button pop (LauncherBody).

import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useUserStore } from "@/features/auth";
import { renamePageTitle } from "@/features/page-management/model/renamePage";
import { QuickCaptureForm } from "@/features/quick-capture/ui/QuickCaptureForm";
import { usePageStore } from "@/store/usePageStore";
import type { PaletteCommand } from "../model/commands";
import type { LauncherView } from "../model/launcher/views";
import { createPage } from "../model/menus/newPageAction";
import { LauncherPreview } from "./LauncherPreview";

/** Closes the launcher; `moved` when the view opened something that now owns focus. */
export type ViewDone = (moved: boolean) => void;

const FIELD = "w-full rounded-md border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] px-2 py-1.5 text-sm text-[var(--osio-fg-default)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-accent)]";
const SUBMIT = "self-end rounded-md bg-[var(--osio-accent)] px-3 py-1.5 text-sm font-medium text-[var(--osio-accent-fg)] hover:opacity-90 disabled:opacity-50";

/** Focuses (and selects) the first field when the view mounts. */
function useAutofocus<T extends HTMLInputElement | HTMLTextAreaElement>(select = false) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    ref.current?.focus();
    if (select) ref.current?.select();
  }, [select]);
  return ref;
}

const RenameView: React.FC<{ pageId: string; title: string; onDone: ViewDone }> = ({ pageId, title, onDone }) => {
  const [name, setName] = useState(title);
  const inputRef = useAutofocus<HTMLInputElement>(true);
  return (
    <form className="flex flex-col gap-3 p-5" onSubmit={(event) => { event.preventDefault(); if (renamePageTitle(pageId, name)) onDone(false); }}>
      <input ref={inputRef} name="launcher-rename" aria-label="New page name" value={name} onChange={(event) => setName(event.target.value)} className={FIELD} />
      <button type="submit" disabled={!name.trim()} className={SUBMIT}>Rename</button>
    </form>
  );
};

// Caveat: the location list caps at LOCATION_CAP pages in store order; a page past the
// cap cannot be picked here (create it from the sidebar's "+" on the parent instead).
const LOCATION_CAP = 100;

/** The active workspace's live pages, the choices for a new page's parent. */
function useLocations(): { id: string; title: string }[] {
  const workspaceId = useUserStore((state) => state.activeWorkspace()?._id);
  const pages = usePageStore((state) => (workspaceId ? state.pages[workspaceId] : undefined));
  return useMemo(() => (pages ?? [])
    .filter((page) => !page.archivedAt)
    .slice(0, LOCATION_CAP)
    .map((page) => ({ id: page._id, title: page.title || "Untitled" })), [pages]);
}

const CreatePageView: React.FC<{ onDone: ViewDone }> = ({ onDone }) => {
  const [title, setTitle] = useState("");
  const [parent, setParent] = useState("");
  const locations = useLocations();
  const inputRef = useAutofocus<HTMLInputElement>();
  function submit(event: React.FormEvent): void {
    event.preventDefault();
    createPage(title.trim() || "Untitled", undefined, parent || undefined);
    onDone(true);
  }
  return (
    <form className="flex flex-col gap-3 p-5" onSubmit={submit}>
      <input ref={inputRef} name="launcher-page-title" aria-label="Page title" placeholder="Untitled" value={title} onChange={(event) => setTitle(event.target.value)} className={FIELD} />
      <select name="launcher-page-location" aria-label="Location" value={parent} onChange={(event) => setParent(event.target.value)} className={FIELD}>
        <option value="">Workspace root</option>
        {locations.map((page) => <option key={page.id} value={page.id}>{page.title}</option>)}
      </select>
      <button type="submit" className={SUBMIT}>Create</button>
    </form>
  );
};

const QuickCaptureView: React.FC<{ onDone: ViewDone }> = ({ onDone }) => {
  const textareaRef = useAutofocus<HTMLTextAreaElement>();
  return <QuickCaptureForm onDone={() => onDone(false)} textareaRef={textareaRef} />;
};

const QuickAiView = React.lazy(() => import("./QuickAiView").then((module) => ({ default: module.QuickAiView })));

export const LauncherViews: React.FC<{ view: LauncherView; commands: readonly PaletteCommand[]; onDone: ViewDone }> = ({ view, commands, onDone }) => {
  switch (view.kind) {
    case "quick-ai": return <QuickAiView view={view} commands={commands} onDone={onDone} />;
    case "rename": return <RenameView pageId={view.pageId} title={view.title} onDone={onDone} />;
    case "create-page": return <CreatePageView onDone={onDone} />;
    case "quick-capture": return <QuickCaptureView onDone={onDone} />;
    case "preview": return <LauncherPreview pageId={view.pageId} title={view.title} />;
    case "list": return null;
  }
};
