/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useInlineCompletion.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's gray text (ADR 0114 LS1–LS5, local source only): what is drawn after the
// caret, how Tab/→/Esc act on it, and the polite line that reads it. The index and the
// drawing rules are pure (launcher/completion*.ts); this only tracks the input's state.

import { useEffect, useMemo, useRef, useState } from "react";
import { useUserStore } from "@/features/auth";
import type { SiteVisit } from "@/shared/lib/webTab/historyBridge";
import { usePageStore } from "@/store/usePageStore";
import type { PaletteCommand } from "./commands";
import { completionAllowed } from "./launcher/completion";
import { localCompletion } from "./launcher/completionIndex";
import { createCompletionAnnouncer } from "./launcher/completionKeys";
import type { PaletteMode } from "./paletteModes";

export interface InlineCompletionInput {
  open: boolean;
  query: string;
  setQuery: (query: string) => void;
  mode: PaletteMode;
  commands: readonly PaletteCommand[];
  frecency: ReadonlyMap<string, number>;
  visits: readonly SiteVisit[];
}

export interface InlineCompletion {
  /** The remainder drawn after the caret; "" when nothing is drawn. */
  gray: string;
  /** The polite live region's text (LS5). */
  live: string;
  /** Local completion is on in this mode, so the input says aria-autocomplete="both". */
  sourceOn: boolean;
  accept: () => void;
  dismiss: () => void;
  inputProps: {
    onSelect: (event: React.SyntheticEvent<HTMLInputElement>) => void;
    onCompositionStart: () => void;
    onCompositionEnd: () => void;
  };
}

/** The read is spoken only once typing has paused this long (LS5). */
const QUIET_MS = 500;

interface Caret { value: string; start: number | null; end: number | null }

export function useInlineCompletion({ open, query, setQuery, mode, commands, frecency, visits }: InlineCompletionInput): InlineCompletion {
  const pages = usePageStore((state) => state.pages);
  const workspaceId = useUserStore((state) => state.activeWorkspace()?._id);
  const [caret, setCaret] = useState<Caret>({ value: "", start: null, end: null });
  const [composing, setComposing] = useState(false);
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  // A value set by code (an accept, a reopen) moves the caret to the end without a select event.
  const atEnd = caret.value !== query;
  const allowed = open && completionAllowed({
    value: query,
    selectionStart: atEnd ? query.length : caret.start,
    selectionEnd: atEnd ? query.length : caret.end,
    composing,
    mode,
  });
  const completion = useMemo(
    () => (allowed && workspaceId ? localCompletion({ pages, workspaceId, commands, visits, frecency }, query) : null),
    [allowed, pages, workspaceId, commands, visits, frecency, query],
  );
  const gray = completion && dismissedFor !== query ? completion.gray : "";
  const live = useSpokenCompletion(open, gray ? query + gray : "");
  return {
    gray,
    live,
    sourceOn: mode === "search",
    accept: () => { if (gray) setQuery(query + gray); },
    dismiss: () => setDismissedFor(query),
    inputProps: {
      onSelect: (event) => {
        const input = event.currentTarget;
        setCaret({ value: input.value, start: input.selectionStart, end: input.selectionEnd });
      },
      onCompositionStart: () => setComposing(true),
      onCompositionEnd: () => setComposing(false),
    },
  };
}

/** "<full>, Tab to accept" once per distinct completion after a quiet period; "" when none. */
function useSpokenCompletion(open: boolean, full: string): string {
  const announcer = useRef(createCompletionAnnouncer());
  const [spoken, setSpoken] = useState({ full: "", said: "" });
  useEffect(() => {
    if (!open) announcer.current.reset();
  }, [open]);
  useEffect(() => {
    if (!full) return;
    const timer = window.setTimeout(() => {
      const said = announcer.current.say(full);
      if (said) setSpoken({ full, said });
    }, QUIET_MS);
    return () => window.clearTimeout(timer);
  }, [full]);
  // Derived, so the line empties the moment the gray text clears or changes.
  return full && spoken.full === full ? spoken.said : "";
}
