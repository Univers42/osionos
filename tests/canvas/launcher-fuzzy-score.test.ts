/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-fuzzy-score.test.ts                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { test } from "node:test";

import { fuzzyScore } from "../../src/widgets/top-bar/model/launcher/fuzzyScore.ts";

// Hand-derived from the constants (match 16, gap start -3, gap extension -1, boundary 8,
// camel/digit 7, consecutive 4, first char x2). A drifted constant changes these numbers.
test("an exact run scores match x3 + first-char boundary x2 + the run carrying that boundary", () => {
  assert.equal(fuzzyScore("abc", "abc"), 16 * 3 + 8 * 2 + 8 + 8);
});

test("a gap of one costs the gap start", () => {
  assert.equal(fuzzyScore("abc", "ac"), 16 * 2 + 8 * 2 - 3);
});

test("a longer gap costs start then extension per extra character", () => {
  // "a" at 0 (32), then 3 skipped columns (-3 -1 -1), "e" at 4 (16).
  assert.equal(fuzzyScore("abcde", "ae"), 32 - 3 - 1 - 1 + 16);
});

test("no subsequence is -Infinity, never a number a sort could keep", () => {
  assert.equal(fuzzyScore("abc", "abd"), Number.NEGATIVE_INFINITY);
  assert.equal(fuzzyScore("ab", "abc"), Number.NEGATIVE_INFINITY);
});

test("boundary > camel > middle of a word; a non-word character scores the non-word bonus", () => {
  assert.equal(fuzzyScore("foo bar", "b"), 16 + 8 * 2);
  assert.equal(fuzzyScore("fooBar", "b"), 16 + 7 * 2);
  assert.equal(fuzzyScore("foobar", "b"), 16);
  assert.equal(fuzzyScore("v2", "2"), 16 + 7 * 2);
  assert.equal(fuzzyScore("a-b", "-"), 16 + 8 * 2);
});

test("leading text before the first match is free", () => {
  assert.equal(fuzzyScore("xxxxx abc", "abc"), fuzzyScore("abc", "abc"));
});

test("the aligner prefers the boundary occurrence over the first one", () => {
  // "p" inside "app" scores 16; "p" at the start of "plan" scores 32.
  assert.equal(fuzzyScore("app plan", "p"), 32);
});

test("a consecutive run outranks the same letters scattered", () => {
  assert.ok(fuzzyScore("projects", "proj") > fuzzyScore("pxrxoxj", "proj"));
});

test("matching is case-insensitive while bonuses read the original case", () => {
  assert.equal(fuzzyScore("ABC", "abc"), fuzzyScore("abc", "abc"));
});

test("an empty pattern matches with score 0", () => {
  assert.equal(fuzzyScore("anything", ""), 0);
});
