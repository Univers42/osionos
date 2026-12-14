/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-ai-guess-gate.test.ts                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS36, LS40, LS44: when the launcher asks main for an AI guess, how the answer becomes
// a gray-text candidate, and which failures stop guessing for the session.

import assert from "node:assert/strict";
import test from "node:test";

import {
  aiGuessAllowed,
  GUESS_BUDGET_MS,
  GUESS_PAUSE_MS,
  guessCandidate,
  guessFailure,
} from "../../src/widgets/top-bar/model/launcher/aiGuessGate.ts";

const base = { mode: "search" as const, formOpen: false, earlierGray: false };
const allowed = (text: string, extra: Partial<Parameters<typeof aiGuessAllowed>[0]> = {}): boolean =>
  aiGuessAllowed({ ...base, text, ...extra });

test("LS36: the pause and the budget are the ruled numbers", () => {
  assert.deepEqual([GUESS_PAUSE_MS, GUESS_BUDGET_MS], [400, 1500]);
});

test("LS36: at least 3 words and 12 to 200 characters", () => {
  assert.equal(allowed("how to make pancakes"), true);
  assert.equal(allowed("pancakes recipe!!!!"), false, "2 words");
  assert.equal(allowed("a b c d e"), false, "9 characters");
  assert.equal(allowed("how to cook"), false, "11 characters");
  assert.equal(allowed("how to cook "), true, "12 characters with the trailing space");
  assert.equal(allowed(`how to ${"x".repeat(193)}`), true, "200 characters");
  assert.equal(allowed(`how to ${"x".repeat(194)}`), false, "201 characters");
});

test("LS36: plain search only, no form, and nothing local or web already drawn", () => {
  assert.equal(allowed("how to make pancakes", { mode: "command" }), false);
  assert.equal(allowed("how to make pancakes", { formOpen: true }), false);
  assert.equal(allowed("how to make pancakes", { earlierGray: true }), false);
});

test("LS36: LS23 refuses what must stay on the device, for every provider", () => {
  for (const text of ["read my notes at ~/notes", "my token is sk-abc123 ok", "send to me@example.com now", "code is 123456 for me"]) {
    assert.equal(allowed(text), false, text);
  }
});

test("LS40: the candidate is the typed text plus the guess, one space between words", () => {
  assert.equal(guessCandidate("how to make", " pancakes"), "how to make pancakes");
  assert.equal(guessCandidate("how to make ", " pancakes"), "how to make pancakes");
  assert.equal(guessCandidate("how to make ", "pancakes"), "how to make pancakes");
  assert.equal(guessCandidate("how to mak", "e pancakes"), "how to make pancakes");
  assert.equal(guessCandidate("how to make", ""), null);
  assert.equal(guessCandidate("how to make ", "   "), null);
});

test("LS44: no provider, auth and rate-limit answers stop the session; a quota waits; the rest drop", () => {
  for (const code of ["no_provider", "provider_auth", "provider_rate_limited", "guess_stopped"]) assert.equal(guessFailure(code), "stop", code);
  assert.equal(guessFailure("guess_quota"), "quota");
  assert.equal(guessFailure("guess_off"), "off");
  for (const code of ["too_slow", "aborted", "provider_error", "provider_unreachable", "invalid_guess", "whatever"]) assert.equal(guessFailure(code), "drop", code);
});
