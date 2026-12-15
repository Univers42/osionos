/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   localMatch.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS22: whether something on this device already answers the typed text, in which case
// no web suggestion request is sent. A prefix of a page title, a command label or a visited
// site counts, and so does a fuzzy match at least as strong as a word-start hit on every typed
// character.
//
// Caveat: the floor is a per-character score, so a mid-word substring ("ogle" in "Toggle
// sidebar") or a scattered match scores under it and the text is still sent; a short exact
// word anywhere in a long title scores over it and keeps the text local.

import { completionIndexes, localCompletion, type CompletionSources } from "./completionIndex.ts";
import { BONUS_BOUNDARY, fuzzyScore, SCORE_MATCH } from "./fuzzyScore.ts";
import type { PrefixIndex } from "./prefixIndex.ts";

const FLOOR_PER_CHAR = SCORE_MATCH + BONUS_BOUNDARY;

function fuzzyHit(index: PrefixIndex, pattern: string): boolean {
  const floor = FLOOR_PER_CHAR * pattern.length;
  return index.entries.some((entry, at) => fuzzyScore(entry.text, pattern, index.folded[at]) >= floor);
}

export function hasLocalMatch(sources: CompletionSources, typed: string): boolean {
  const text = typed.trim();
  if (localCompletion(sources, text)) return true;
  const pattern = text.toLowerCase();
  const { pages, commands, sites } = completionIndexes(sources);
  return [pages, commands, sites].some((index) => fuzzyHit(index, pattern));
}
