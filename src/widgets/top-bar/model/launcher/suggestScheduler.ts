/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   suggestScheduler.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// ADR 0114 LS21 and LS7: one debounced request per pause, and only the newest query's answer is
// drawn. Main aborts its own previous request; this side drops whatever a stale id brings back.

import type { WebSuggestBridge } from "@/shared/lib/webTab/suggestBridge";

export const SUGGEST_DEBOUNCE_MS = 150;

export interface SuggestTimer {
  set(run: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

export const realTimer: SuggestTimer = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export interface SuggestSchedulerOptions {
  readonly bridge: WebSuggestBridge;
  readonly onAnswer: (text: string, rows: readonly string[]) => void;
  readonly timer?: SuggestTimer;
  readonly delayMs?: number;
}

export interface SuggestScheduler {
  ask(engineId: string, text: string): void;
  cancel(): void;
}

export function createSuggestScheduler(options: SuggestSchedulerOptions): SuggestScheduler {
  const timer = options.timer ?? realTimer;
  let latest = 0;
  let pending: unknown = null;

  const stopPause = () => {
    if (pending !== null) timer.clear(pending);
    pending = null;
  };

  const send = (engineId: string, text: string, id: number) => {
    options.bridge.query(engineId, text, id).then(
      (answer) => {
        if (answer.queryId !== id || id !== latest) return;
        options.onAnswer(text, answer.paused ? [] : answer.suggestions);
      },
      () => undefined,
    );
  };

  return {
    ask(engineId, text) {
      stopPause();
      const id = ++latest;
      pending = timer.set(() => {
        pending = null;
        send(engineId, text, id);
      }, options.delayMs ?? SUGGEST_DEBOUNCE_MS);
    },
    cancel() {
      stopPause();
      latest += 1;
      options.bridge.cancel();
    },
  };
}
