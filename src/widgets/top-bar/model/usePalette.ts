/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   usePalette.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useEffect } from "react";
import { create } from "zustand";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import { isAutomationsEnabled } from "@/shared/config/featureFlags";
import { captureFocus } from "./focusReturn";
import { popFrame, pushFrame, type LauncherView, type ViewFrame } from "./launcher/views";
import { literalQuery } from "./paletteModes";

interface PaletteState {
  open: boolean;
  query: string;
  /** Bumped on every open request so the search input can re-focus itself. */
  focusSeq: number;
  setQuery: (query: string) => void;
  setOpen: (open: boolean) => void;
  /** Opens a search for `text` as written: a title starting with a prefix ("#1 roadmap") is not read as a mode. */
  openSearch: (text?: string) => void;
  /** Opens the bar in one mode, the caret after its prefix. */
  openWith: (prefix: string) => void;
  openCommand: () => void;
  close: () => void;
  /** The views over the root list (L4); empty while the root list shows. */
  views: ViewFrame[];
  /** What the live region last said about a push or pop. */
  announcement: string;
  /** Covers the current view with `view`, whose search text starts as `query`. */
  pushView: (view: LauncherView, query?: string) => void;
  /** Returns to the view below, its search text as it was left; false when none is open. */
  popView: () => boolean;
}

const NO_VIEWS = { views: [] as ViewFrame[], announcement: "" };

// A pushed view still owns the panel when its own input is empty (Backspace pops it).
export function launcherExpanded({ open, query, views }: PaletteState): boolean {
  return open && (query !== "" || views.length > 0);
}

export const usePalette = create<PaletteState>((set, get) => {
  /** Opens with `query`, recording where focus was when the bar was closed (LC5). */
  const openAt = (query: string) => {
    if (!get().open) captureFocus();
    set((state) => ({ ...NO_VIEWS, open: true, query, focusSeq: state.focusSeq + 1 }));
  };
  return {
    open: false,
    query: "",
    focusSeq: 0,
    setQuery: (query) => set({ query }),
    setOpen: (open) => set(open ? { open } : { ...NO_VIEWS, open }),
    openSearch: (text = "") => openAt(literalQuery(text)),
    openWith: (prefix) => openAt(prefix),
    openCommand: () => openAt(">"),
    close: () => set({ ...NO_VIEWS, open: false, query: "" }),
    ...NO_VIEWS,
    pushView: (view, query = "") => set((state) => {
      const pushed = pushFrame(state.views, view, state.query);
      return { views: pushed.stack, announcement: pushed.announcement, query, focusSeq: state.focusSeq + 1 };
    }),
    popView: () => {
      const popped = popFrame(get().views);
      if (!popped) return false;
      set((state) => ({ views: popped.stack, announcement: popped.announcement, query: popped.query, focusSeq: state.focusSeq + 1 }));
      return true;
    },
  };
});

/**
 * Global top-bar chords, mounted once by TopBar: ⌘K search, ⌘⇧P command,
 * ⌘\ split-right. None collide with the inline editor (which owns ⌘B/I/U/E,
 * ⌘⇧L link, ⌘⇧X strike) or with command mode's '>' (detected only inside the
 * top-bar input, never document-wide).
 */
export function useTopBarHotkeys(): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (isAutomationsEnabled()) return; // the automation dispatcher owns these chords
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "k") {
        event.preventDefault();
        // While open, ⌘K belongs to the launcher's action panel; re-opening would reset the query (F3).
        if (!usePalette.getState().open) usePalette.getState().openSearch();
      } else if (key === "p" && event.shiftKey) {
        event.preventDefault();
        usePalette.getState().openCommand();
      } else if (key === "\\") {
        event.preventDefault();
        const layout = useWorkspaceLayout.getState();
        layout.splitActivePane(layout.activePaneId, "row");
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
}
