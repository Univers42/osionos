/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   fuzzyScore.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Stage 2 of the launcher rank: an alignment score in the manner of fzf's FuzzyMatchV2 (MIT),
// reimplemented from its published description, not copied. A Smith-Waterman-style DP over
// pattern x text, two rolling rows, where a gap is charged start-then-extension and a matched
// character earns a bonus for where it sits (word boundary, camelCase hump, digit run).
// O(m·n) time per call, O(n) scratch reused across calls: the ranker calls this up to 200
// times per keystroke, so the rows are pooled instead of allocated per call.
// Caveat: one score, no positions — it cannot drive match highlighting; that needs a
// backtrace this does not keep. Letters outside ASCII count as letters by case mapping only,
// so a caseless script (CJK) gets no word-boundary bonus inside a run of its characters.

export const SCORE_MATCH = 16;
export const SCORE_GAP_START = -3;
export const SCORE_GAP_EXTENSION = -1;
export const BONUS_BOUNDARY = 8;
export const BONUS_NON_WORD = 8;
export const BONUS_CAMEL_DIGIT = 7;
export const BONUS_CONSECUTIVE = 4;
export const FIRST_CHAR_MULTIPLIER = 2;

const UNREACHABLE = -1_000_000_000;

// Character classes. Plain numbers, not an enum: node's type stripping runs these files as-is.
const WHITE = 0;
const NON_WORD = 1;
const LOWER = 2;
const UPPER = 3;
const DIGIT = 4;

function classOf(code: number, char: string): number {
  if (code >= 97 && code <= 122) return LOWER;
  if (code >= 65 && code <= 90) return UPPER;
  if (code >= 48 && code <= 57) return DIGIT;
  if (code === 32 || code === 9 || code === 10 || code === 13) return WHITE;
  if (code < 128) return NON_WORD;
  const lower = char.toLowerCase();
  if (lower === char.toUpperCase()) return NON_WORD;
  return lower === char ? LOWER : UPPER;
}

function bonusFor(previous: number, current: number): number {
  if (current === WHITE) return BONUS_BOUNDARY;
  if (current === NON_WORD) return BONUS_NON_WORD;
  if (previous === WHITE || previous === NON_WORD) return BONUS_BOUNDARY;
  if (previous === LOWER && current === UPPER) return BONUS_CAMEL_DIGIT;
  if (previous !== DIGIT && current === DIGIT) return BONUS_CAMEL_DIGIT;
  return 0;
}

let capacity = 0;
let bonus = new Int32Array(0);
let prevScore = new Int32Array(0);
let prevRun = new Int32Array(0);
let curScore = new Int32Array(0);
let curRun = new Int32Array(0);

function ensureCapacity(length: number): void {
  if (length <= capacity) return;
  capacity = Math.max(length, capacity * 2, 64);
  bonus = new Int32Array(capacity);
  prevScore = new Int32Array(capacity);
  prevRun = new Int32Array(capacity);
  curScore = new Int32Array(capacity);
  curRun = new Int32Array(capacity);
}

function fillBonuses(text: string): void {
  let previous = WHITE;
  for (let j = 0; j < text.length; j += 1) {
    const current = classOf(text.charCodeAt(j), text[j]);
    bonus[j] = bonusFor(previous, current);
    previous = current;
  }
}

/** Fills the current row for pattern character `row`; returns the best score of a match there. */
function fillRow(lowerText: string, patternCode: number, row: number): number {
  let best = UNREACHABLE;
  for (let j = 0; j < lowerText.length; j += 1) {
    let matched = UNREACHABLE;
    let run = 0;
    if (lowerText.charCodeAt(j) === patternCode) {
      if (row === 0) {
        matched = SCORE_MATCH + bonus[j] * FIRST_CHAR_MULTIPLIER;
        run = 1;
      } else if (j > 0 && prevScore[j - 1] > UNREACHABLE) {
        // A run keeps the bonus of its first character, unless a stronger boundary starts a new run.
        run = prevRun[j - 1] + 1;
        let earned = bonus[j];
        const head = run > 1 ? bonus[j - run + 1] : earned;
        if (run > 1 && earned >= BONUS_BOUNDARY && earned > head) run = 1;
        else if (run > 1) earned = Math.max(earned, BONUS_CONSECUTIVE, head);
        matched = prevScore[j - 1] + SCORE_MATCH + earned;
      }
    }
    const gap = j === 0 ? UNREACHABLE : curScore[j - 1] + (curRun[j - 1] > 0 ? SCORE_GAP_START : SCORE_GAP_EXTENSION);
    const kept = matched > UNREACHABLE && matched >= gap;
    curScore[j] = kept ? matched : Math.max(gap, UNREACHABLE);
    curRun[j] = kept ? run : 0;
    if (kept && matched > best) best = matched;
  }
  return best;
}

/**
 * Alignment score of `pattern` (already lowercase) inside `text`; -Infinity when `pattern`
 * is not a subsequence of `text`. `lowerText` is `text.toLowerCase()` when the caller has it
 * precomputed; bonuses read `text`, so camelCase humps count.
 */
export function fuzzyScore(text: string, pattern: string, lowerText = text.toLowerCase()): number {
  if (pattern.length === 0) return 0;
  if (pattern.length > lowerText.length) return Number.NEGATIVE_INFINITY;
  // A case mapping that changes the length ("İ" lowercases to two code units) misaligns the
  // columns, so the bonuses then read the lowercase text.
  ensureCapacity(lowerText.length);
  fillBonuses(lowerText.length === text.length ? text : lowerText);
  let best = UNREACHABLE;
  for (let row = 0; row < pattern.length; row += 1) {
    if (row > 0) {
      [prevScore, curScore] = [curScore, prevScore];
      [prevRun, curRun] = [curRun, prevRun];
    }
    best = fillRow(lowerText, pattern.charCodeAt(row), row);
    if (best === UNREACHABLE) return Number.NEGATIVE_INFINITY;
  }
  return best;
}
