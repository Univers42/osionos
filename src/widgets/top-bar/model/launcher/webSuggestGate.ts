/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   webSuggestGate.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS17, LS22: whether a typed text may go to the search engine for suggestions, and
// which engines have a suggestion source at all. The cheap checks run first; the local match
// (an index walk) runs only when everything else would send.

import { normalizeBrowserUrl } from "@/shared/lib/webTab";
import { SEARCH_ENGINES } from "@/shared/lib/webTab/searchEngines";
import type { PaletteMode } from "../paletteModes.ts";
import { looksSecret } from "./secretShape.ts";

export type SuggestEngineId = "duckduckgo" | "google";

export interface WebSuggestQuery {
  readonly mode: PaletteMode;
  readonly formOpen: boolean;
  readonly text: string;
}

const MIN_CHARS = 2;
const MAX_CHARS = 100;
const SUGGEST_ENGINES: ReadonlySet<string> = new Set<SuggestEngineId>(["duckduckgo", "google"]);

export function webSuggestAllowed({ mode, formOpen, text }: WebSuggestQuery, hasLocalMatch: (typed: string) => boolean): boolean {
  const typed = text.trim();
  if (mode !== "search" || formOpen || typed.length < MIN_CHARS || typed.length > MAX_CHARS) return false;
  if (normalizeBrowserUrl(typed) !== null || looksSecret(typed)) return false;
  return !hasLocalMatch(typed);
}

/** The suggestion source for the chosen engine's template; null for any other engine. */
export function suggestEngineId(template: string): SuggestEngineId | null {
  const engine = SEARCH_ENGINES.find((candidate) => candidate.template === template);
  return engine && SUGGEST_ENGINES.has(engine.id) ? (engine.id as SuggestEngineId) : null;
}
