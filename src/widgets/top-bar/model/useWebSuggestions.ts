/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useWebSuggestions.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// ADR 0114 LS17–LS31 in the launcher: asks main for web suggestions when the gate allows, after
// the notice has been drawn once on this device, and turns the answer into rows and gray-text
// candidates. The engine is read per ask: changing it happens in a form view, which the gate
// refuses, so the request in flight is cancelled before the new engine can be chosen (LS25).

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { chosenSearchEngine, searchEngineHost } from "@/shared/lib/webTab";
import { desktopSuggestBridge } from "@/shared/lib/webTab/suggestBridge";
import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import type { CompletionSources } from "./launcher/completionIndex";
import { hasLocalMatch } from "./launcher/localMatch";
import { createSuggestScheduler } from "./launcher/suggestScheduler";
import { WEB_SEARCH_ACTIONS } from "./launcher/webSearchActions";
import { suggestEngineId, webSuggestAllowed } from "./launcher/webSuggestGate";
import { webSuggestPrefs } from "./launcher/webSuggestPrefs";
import { webCandidates, webSuggestRows, type WebAnswer } from "./launcher/webSuggestRows";
import type { PaletteMode } from "./paletteModes";
import type { PaletteResult } from "./search";

export interface WebSuggestionsInput {
  open: boolean;
  query: string;
  mode: PaletteMode;
  formOpen: boolean;
  sources: CompletionSources | null;
}

export interface WebSuggestions {
  rows: readonly PaletteResult[];
  /** The current query's suggestions, for gray text after local (LS27). */
  candidates: readonly string[];
  /** Called once the notice row is on screen; only then may a request leave (LS24). */
  noticeShown: () => void;
}

const NO_ANSWER: WebAnswer = { text: "", rows: [] };

function turnOff(): void {
  webSuggestPrefs.setOff(true);
  useToastStore.getState().push({ kind: "success", title: "Web suggestions are off. Turn them on again in Web search engine." });
}

export function useWebSuggestions({ open, query, mode, formOpen, sources }: WebSuggestionsInput): WebSuggestions {
  const prefs = useSyncExternalStore(webSuggestPrefs.subscribe, webSuggestPrefs.get);
  const [answer, setAnswer] = useState<WebAnswer>(NO_ANSWER);
  const scheduler = useMemo(() => {
    const bridge = desktopSuggestBridge();
    return bridge ? createSuggestScheduler({ bridge, onAnswer: (text, rows) => setAnswer({ text, rows }) }) : null;
  }, []);
  // The notice stays for the rest of the open in which it was first drawn.
  const [noticeOpen, setNoticeOpen] = useState(false);
  if (!open && noticeOpen) setNoticeOpen(false);
  const template = chosenSearchEngine();
  const engineId = suggestEngineId(template);
  const text = query.trim();
  const wanted = useMemo(
    () => open && !prefs.off && scheduler !== null && engineId !== null
      && webSuggestAllowed({ mode, formOpen, text }, (typed) => sources === null || hasLocalMatch(sources, typed)),
    [open, prefs.off, scheduler, engineId, mode, formOpen, text, sources],
  );
  const sending = wanted && prefs.noticed;

  useEffect(() => {
    if (!sending || !scheduler || !engineId) return;
    scheduler.ask(engineId, text);
    return () => scheduler.cancel();
  }, [sending, scheduler, engineId, text]);

  const current = sending ? answer : NO_ANSWER;
  const rows = useMemo(
    () => webSuggestRows({
      typed: text,
      answer: current,
      showNotice: wanted && (!prefs.noticed || noticeOpen),
      host: searchEngineHost(template),
      search: WEB_SEARCH_ACTIONS.search,
      turnOff,
    }),
    [text, current, wanted, prefs.noticed, noticeOpen, template],
  );
  const noticeShown = useCallback(() => {
    if (noticeOpen) return;
    setNoticeOpen(true);
    webSuggestPrefs.markNoticed();
  }, [noticeOpen]);
  const candidates = useMemo(() => webCandidates(text, current), [text, current]);
  return { rows, candidates, noticeShown };
}
