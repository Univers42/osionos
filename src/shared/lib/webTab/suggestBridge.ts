/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   suggestBridge.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// ADR 0114 LS17–LS18: the desktop main process fetches web suggestions; the renderer only sends
// an engine id, the typed text and a query id. The web build and remote profiles have no bridge,
// so they never suggest from the web.

export interface WebSuggestAnswer {
  /** Echoes the request's id; null when main refused the request as malformed. */
  readonly queryId: number | null;
  /** At most 4 plain strings, already cleaned by main (LS20). */
  readonly suggestions: readonly string[];
  /** True when main's per-minute budget is spent (LS21): show nothing, quietly. */
  readonly paused?: boolean;
}

export interface WebSuggestBridge {
  query(engineId: string, text: string, queryId: number): Promise<WebSuggestAnswer>;
  /** Aborts the request in flight in main. */
  cancel(): void;
}

type SuggestScope = { osionosDesktop?: { webSuggest?: WebSuggestBridge } };

export function desktopSuggestBridge(scope: SuggestScope = globalThis as SuggestScope): WebSuggestBridge | null {
  return scope.osionosDesktop?.webSuggest ?? null;
}
