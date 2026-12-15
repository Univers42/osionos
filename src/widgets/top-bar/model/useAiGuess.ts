/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useAiGuess.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS32-LS44 in the launcher: an opt-in AI guess, desktop files edition only. The toggle
// is read from main on each open, so the owner's change in Settings applies to the next open;
// the guess is last in the gray-text order (LS7) and never becomes a row, a run or a chat.

import { useCallback, useEffect, useMemo, useState } from "react";
import { readGuessSettings, requestGuess } from "@/features/ai/api/localGuess";
import { IS_LOCAL_FILES_EDITION } from "@/shared/api/client";
import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import { aiGuessAllowed } from "./launcher/aiGuessGate";
import { createGuessAsker, type GuessNotice, type GuessSession } from "./launcher/guessAsker";
import type { PaletteMode } from "./paletteModes";

export interface AiGuessInput {
  open: boolean;
  query: string;
  mode: PaletteMode;
  formOpen: boolean;
  /** Local or web gray text is drawn for this query, so no guess is asked for (LS36). */
  earlierGray: boolean;
}

export interface AiGuess {
  candidates: readonly string[];
  /** Esc and blur (LS37); a keystroke, a mode change and closing cancel through the effect. */
  abort: () => void;
}

// One per window: a refused key or a spent quota stays known across launcher openings.
const session: GuessSession = { stopped: false, quotaNoticed: false };

const NOTICES: Record<GuessNotice, string> = {
  stop: "AI guesses are off until restart: the provider refused them. Check Settings › AI.",
  quota: "AI guesses are paused: the per-minute or per-day limit is reached.",
};

const showNotice = (kind: GuessNotice) => useToastStore.getState().push({ kind: "success", title: NOTICES[kind] });

const NO_ANSWER = { text: "", candidate: "" };

export function useAiGuess({ open, query, mode, formOpen, earlierGray }: AiGuessInput): AiGuess {
  const [on, setOn] = useState(false);
  const [answer, setAnswer] = useState(NO_ANSWER);
  if (!open && on) setOn(false);
  const asker = useMemo(
    () => createGuessAsker({ request: requestGuess, session, onNotice: showNotice, onCandidate: (text, candidate) => setAnswer({ text, candidate }) }),
    [],
  );

  useEffect(() => {
    if (!open || !IS_LOCAL_FILES_EDITION) return;
    let live = true;
    readGuessSettings().then(
      (settings) => { if (live) setOn(settings.on && settings.host !== null); },
      () => undefined,
    );
    return () => { live = false; };
  }, [open]);

  const wanted = open && on && !session.stopped && aiGuessAllowed({ mode, formOpen, text: query, earlierGray });
  useEffect(() => {
    if (!wanted) return;
    asker.ask(query);
    return () => asker.cancel();
  }, [wanted, asker, query]);

  const abort = useCallback(() => asker.cancel(), [asker]);
  const candidates = useMemo(
    () => (wanted && answer.text === query && answer.candidate ? [answer.candidate] : []),
    [wanted, answer, query],
  );
  return { candidates, abort };
}
