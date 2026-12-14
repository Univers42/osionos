/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   guessAsker.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS36-LS44: one AI guess per typing pause, in the renderer. Main owns the quotas and
// the provider; this owns the pause, the single in-flight request and what a late or failed
// answer means. It never touches the chat store or a conversation (LS32): a guess is not a run.

import type { GuessAnswer } from "@/features/ai/api/localGuess";

import { GUESS_BUDGET_MS, GUESS_PAUSE_MS, guessCandidate, guessFailure } from "./aiGuessGate.ts";
import { realTimer, type SuggestTimer } from "./suggestScheduler.ts";

/** Lives as long as the window, so a stop or a quota notice outlasts one launcher opening. */
export interface GuessSession {
  stopped: boolean;
  quotaNoticed: boolean;
}

export type GuessNotice = "stop" | "quota";

export interface GuessAskerOptions {
  readonly request: (text: string, queryId: number, signal: AbortSignal) => Promise<GuessAnswer>;
  readonly onCandidate: (text: string, candidate: string) => void;
  readonly onNotice: (kind: GuessNotice) => void;
  readonly session: GuessSession;
  readonly timer?: SuggestTimer;
  readonly now?: () => number;
}

export interface GuessAsker {
  ask(text: string): void;
  /** Esc, blur, close, a newer keystroke or a chat request (LS37). */
  cancel(): void;
}

export function createGuessAsker(options: GuessAskerOptions): GuessAsker {
  const { session } = options;
  const timer = options.timer ?? realTimer;
  const now = options.now ?? (() => performance.now());
  let latest = 0;
  let pending: unknown = null;
  let inFlight: AbortController | null = null;

  const fail = (code: unknown) => {
    const meaning = guessFailure(typeof code === "string" ? code : "");
    if (meaning === "stop" && !session.stopped) {
      session.stopped = true;
      options.onNotice("stop");
    } else if (meaning === "quota" && !session.quotaNoticed) {
      session.quotaNoticed = true;
      options.onNotice("quota");
    }
  };

  const send = (text: string, id: number) => {
    const started = now();
    const controller = new AbortController();
    inFlight = controller;
    options.request(text, id, controller.signal).then(
      (answer) => {
        if (id !== latest || answer.queryId !== id || now() - started > GUESS_BUDGET_MS) return;
        const candidate = guessCandidate(text, answer.guess);
        if (candidate !== null) options.onCandidate(text, candidate);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        fail((error as { code?: unknown } | null)?.code);
      },
    );
  };

  // Caveat: an abort stops the stream, so it saves output tokens only; the prompt reached the
  // provider and is billed as soon as the request left main.
  const cancel = () => {
    if (pending !== null) timer.clear(pending);
    pending = null;
    inFlight?.abort();
    inFlight = null;
    latest += 1;
  };

  return {
    ask(text) {
      cancel();
      if (session.stopped) return;
      const id = latest;
      pending = timer.set(() => {
        pending = null;
        send(text, id);
      }, GUESS_PAUSE_MS);
    },
    cancel,
  };
}
