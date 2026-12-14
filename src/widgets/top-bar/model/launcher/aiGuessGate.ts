/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   aiGuessGate.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS36, LS40, LS44: the renderer's half of the AI guess. Main validates the same bounds
// again and owns the quotas (LS38); this decides only whether a pause is worth asking about,
// and turns main's already-cleaned answer into a gray-text candidate.

import type { PaletteMode } from "../paletteModes.ts";
import { looksSecret } from "./secretShape.ts";

/** LS36: typing must have paused this long before a guess is asked for. */
export const GUESS_PAUSE_MS = 400;
/** LS41: a guess that lands later than this after the pause is dropped silently. */
export const GUESS_BUDGET_MS = 1500;

const MIN_CHARS = 12;
const MAX_CHARS = 200;
const MIN_WORDS = 3;

export interface AiGuessQuery {
  readonly mode: PaletteMode;
  readonly formOpen: boolean;
  readonly text: string;
  /** Local or web gray text is already drawn for this text (LS7). */
  readonly earlierGray: boolean;
}

export function aiGuessAllowed({ mode, formOpen, text, earlierGray }: AiGuessQuery): boolean {
  if (mode !== "search" || formOpen || earlierGray) return false;
  if (text.length < MIN_CHARS || text.length > MAX_CHARS) return false;
  if (text.trim().split(/\s+/).length < MIN_WORDS) return false;
  return !looksSecret(text);
}

/** The typed text plus the guess, or null when the guess adds nothing. A guess that starts a new
 *  word after a typed trailing space keeps one space, not two. */
export function guessCandidate(typed: string, guess: string): string | null {
  const added = /\s$/.test(typed) ? guess.trimStart() : guess;
  return added.trim() ? typed + added : null;
}

export type GuessFailure = "stop" | "quota" | "drop";

const STOPS: ReadonlySet<string> = new Set(["no_provider", "provider_auth", "provider_rate_limited", "guess_stopped"]);

/** LS44: what a failed guess means for the rest of the session. A `guess_off` is main refusing
 *  on the device, so it only drops: nothing left the machine and the toggle is read per open. */
export function guessFailure(code: string): GuessFailure {
  if (STOPS.has(code)) return "stop";
  return code === "guess_quota" ? "quota" : "drop";
}
