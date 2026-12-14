/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-completion.test.ts                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Inline completion, the pure half (ADR 0114 LS1, LS2, LS7).

import assert from "node:assert/strict";
import test from "node:test";

import {
  completionAllowed,
  createCompletionGate,
  grayTextFor,
  type CompletionInputState,
} from "../../src/widgets/top-bar/model/launcher/completion.ts";

test("LS1: the gray text is the candidate's remainder after a case-insensitive prefix", () => {
  assert.equal(grayTextFor("pyt", "Python"), "hon");
  assert.equal(grayTextFor("PYT", "python"), "hon");
  assert.equal(grayTextFor("yth", "Python"), "");
  assert.equal(grayTextFor("Python", "Python"), "");
  assert.equal(grayTextFor("", "Python"), "");
});

test("LS1: NFC on both sides, so a decomposed é matches a composed one", () => {
  assert.equal(grayTextFor("Café", "Café crème"), " crème");
  assert.equal(grayTextFor("Café", "Café crème"), " crème");
});

const plain: CompletionInputState = { value: "pyt", selectionStart: 3, selectionEnd: 3, composing: false, mode: "search" };

test("LS2: allowed only with the caret at the end, no selection, no IME, LTR text, plain search", () => {
  assert.equal(completionAllowed(plain), true);
  assert.equal(completionAllowed({ ...plain, selectionStart: 1, selectionEnd: 1 }), false, "caret in the middle");
  assert.equal(completionAllowed({ ...plain, selectionStart: 0, selectionEnd: 3 }), false, "a selection");
  assert.equal(completionAllowed({ ...plain, value: "日本", selectionStart: 2, selectionEnd: 2, composing: true }), false, "CJK composition");
  assert.equal(completionAllowed({ ...plain, value: "שלום", selectionStart: 4, selectionEnd: 4 }), false, "Hebrew");
  assert.equal(completionAllowed({ ...plain, value: "?py", selectionStart: 3, selectionEnd: 3, mode: "help" }), false, "a ? mode");
  for (const mode of ["ask", "people", "command", "setting", "messages"] as const) {
    assert.equal(completionAllowed({ ...plain, mode }), false, mode);
  }
  assert.equal(completionAllowed({ ...plain, value: "", selectionStart: 0, selectionEnd: 0 }), false, "empty");
});

test("LS7: a late answer for older text draws nothing; a lower source never replaces a higher one", () => {
  const gate = createCompletionGate();
  const ab = gate.begin("ab");
  const abc = gate.begin("abc");
  assert.equal(gate.offer({ queryId: ab, source: "local", text: "ab", gray: "cdef" }), false, "stale id");
  assert.equal(gate.current().gray, "");
  assert.equal(gate.offer({ queryId: abc, source: "web", text: "abc", gray: "xyz" }), true);
  assert.equal(gate.offer({ queryId: abc, source: "local", text: "abc", gray: "def" }), true, "local outranks web");
  assert.equal(gate.offer({ queryId: abc, source: "ai", text: "abc", gray: "zzz" }), false, "ai never replaces local");
  assert.equal(gate.offer({ queryId: abc, source: "web", text: "abc", gray: "zzz" }), false, "web never replaces local");
  assert.deepEqual(gate.current(), { queryId: abc, text: "abc", source: "local", gray: "def" });
  gate.clear();
  assert.equal(gate.current().gray, "");
});
