/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   completionKeys.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher input's own keys while gray text is shown (ADR 0114 LS3). They are decided
// before the list's handler or the early-key buffer sees them: a Tab that accepts must never
// be held and replayed into the list, whose Tab starts Quick AI.

import { isListKey, type LauncherKey, type LauncherKeyBuffer, type LauncherKeyHandler } from "../launcherKeyBuffer";

export type CompletionKeyAction = "accept" | "dismiss";

export function completionKeyAction(event: Pick<LauncherKey, "key" | "shiftKey" | "ctrlKey" | "metaKey" | "altKey">, gray: string): CompletionKeyAction | null {
  if (!gray || event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.key === "Escape") return "dismiss";
  if ((event.key === "Tab" || event.key === "ArrowRight") && !event.shiftKey) return "accept";
  return null;
}

export interface InputKeyRoute {
  completion: { gray: string; accept: () => void; dismiss: () => void };
  handler: { current: LauncherKeyHandler | null };
  buffer: LauncherKeyBuffer;
  /** The list is shown and no form covers it, so a list key typed before it mounts is held. */
  holdsListKeys: boolean;
  /** Esc's own meaning on the input, when it has one (touch with no stacked view closes). */
  escape?: () => void;
}

export function routeInputKey(event: LauncherKey, route: InputKeyRoute): void {
  const action = completionKeyAction(event, route.completion.gray);
  if (action) {
    event.preventDefault();
    if (action === "accept") route.completion.accept();
    else route.completion.dismiss();
    return;
  }
  if (event.key === "Escape" && route.escape) { route.escape(); return; }
  if (!route.handler.current || route.buffer.size() > 0) {
    if (isListKey(event) && route.holdsListKeys) { event.preventDefault(); route.buffer.push(event); }
    return;
  }
  route.handler.current(event);
}

/** The polite live region's text: each distinct completion once, so a pause on the same
 *  suggestion is not read again (LS5). */
export function createCompletionAnnouncer(): { say: (full: string) => string; reset: () => void } {
  let spoken = new Set<string>();
  return {
    say: (full) => {
      if (!full || spoken.has(full)) return "";
      spoken.add(full);
      return `${full}, Tab to accept`;
    },
    reset: () => { spoken = new Set(); },
  };
}
