/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-prefix-index.test.ts                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The prefix index behind local gray text (ADR 0114 LS8): sorted, binary-searched, and the
// best entry of a prefix range picked by frecency, then length, then build order.

import assert from "node:assert/strict";
import test from "node:test";

import { bestCompletion, buildPrefixIndex } from "../../src/widgets/top-bar/model/launcher/prefixIndex.ts";

const entry = (text: string, frecency = Number.NEGATIVE_INFINITY, key = `page:${text}`) => ({ text, key, frecency });

test("LS8: the most frecent entry starting with the typed text wins", () => {
  const index = buildPrefixIndex([entry("Python notes", 10), entry("Pyramid", 50), entry("Python", 30), entry("Ruby", 99)]);
  assert.deepEqual(bestCompletion(index, "py"), { text: "Pyramid", key: "page:Pyramid", gray: "ramid" });
  assert.deepEqual(bestCompletion(index, "pyt")?.gray, "hon");
  assert.equal(bestCompletion(index, "yth"), null, "a substring is not a prefix");
  assert.equal(bestCompletion(index, "z"), null);
  assert.equal(bestCompletion(index, ""), null);
});

test("LS8: with no frecency the shorter text, then the first built, wins", () => {
  const index = buildPrefixIndex([entry("Roadmap 2027"), entry("Roadmap"), entry("Roadmap 2026")]);
  assert.equal(bestCompletion(index, "road")?.text, "Roadmap");
  const tie = buildPrefixIndex([entry("abc", 1, "a"), entry("abd", 1, "b")]);
  assert.equal(bestCompletion(tie, "ab")?.key, "a");
});

test("LS8: an entry equal to the typed text is skipped for a longer one", () => {
  const index = buildPrefixIndex([entry("Road", 100), entry("Roadmap", 1)]);
  assert.equal(bestCompletion(index, "road")?.text, "Roadmap");
  assert.equal(bestCompletion(index, "roadmap"), null);
});

test("LS8: case and NFC fold for matching, the candidate's own case in the gray text", () => {
  const index = buildPrefixIndex([entry("Café Crème", 1)]);
  assert.equal(bestCompletion(index, "CAFÉ c")?.gray, "rème");
});

test("LS8: a large index answers every prefix length", () => {
  const items = Array.from({ length: 2000 }, (_, i) => entry(`page ${String(i).padStart(4, "0")}`, i % 7));
  const index = buildPrefixIndex(items);
  assert.equal(bestCompletion(index, "page 19")?.text.startsWith("page 19"), true);
  assert.equal(bestCompletion(index, "page 1999"), null);
  // frecency 6 at i ≡ 6 (mod 7); the first such under "page 00" is 6.
  assert.equal(bestCompletion(index, "page 00")?.text, "page 0006");
});

test("LS8: a corrupt (NaN) frecency ranks as never picked, below any real pick", () => {
  const index = buildPrefixIndex([
    { text: "pya", key: "page:a", frecency: Number.NaN },
    { text: "pybb", key: "page:b", frecency: 5 },
    { text: "pyc", key: "page:c", frecency: -Infinity },
  ]);
  assert.equal(bestCompletion(index, "py")?.key, "page:b");
  assert.equal(bestCompletion(index, "pya")?.key ?? null, null);
  const unpicked = buildPrefixIndex([
    { text: "pyaa", key: "page:a", frecency: Number.NaN },
    { text: "pyb", key: "page:b", frecency: -Infinity },
  ]);
  assert.equal(bestCompletion(unpicked, "py")?.key, "page:b");
});
