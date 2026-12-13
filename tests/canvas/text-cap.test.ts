/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   text-cap.test.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/09 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/09 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { inlineCommitValue } from "../../src/shared/notion-database-sys/src/components/views/table/cellRenderers/InlineInput.tsx";
import { resolveColumnTool } from "../../src/shared/notion-database-sys/src/store/live/columnTool.ts";
import {
  acceptCapped, countChars, textCapOf,
} from "../../src/shared/notion-database-sys/src/store/live/textCap.ts";

test("character counts match engine code points", () => {
  assert.equal(countChars(""), 0);
  assert.equal(countChars("abc"), 3);
  assert.equal(countChars("👍"), 1);
  assert.equal(countChars("\u00e9"), 1);
  assert.equal(countChars("e\u0301"), 2);
  assert.equal(countChars("🇫🇷"), 2);
  assert.equal(countChars("a".repeat(10_000)), 10_000);
});

const hard = { max: 5, hard: true };

test("hard caps refuse the whole paste and allow five supplementary characters", () => {
  assert.equal(acceptCapped("abcde", "", hard), true);
  assert.equal(acceptCapped("abcdef", "abcde", hard), false);
  assert.equal(acceptCapped("abcdefghij", "", hard), false);
  assert.equal(acceptCapped("👍👍👍👍👍", "", hard), true);
});

test("existing over-cap text can shrink or stay the same length and reopening writes nothing", () => {
  assert.equal(acceptCapped("abcdef", "abcdefg", hard), true);
  assert.equal(acceptCapped("abcdefx", "abcdefg", hard), true);
  assert.equal(acceptCapped("abcdefgh", "abcdefg", hard), false);
  assert.equal(inlineCommitValue("abcdefg", "text", "abcdefg"), undefined);
});

test("soft caps accept overlong text", () => {
  assert.equal(acceptCapped("abcdefghij", "", { max: 5, hard: false }), true);
});

test("only declared caps apply in both raw and smart mode", () => {
  assert.equal(textCapOf(undefined), null);
  const contract = { family: "text", affinity: "text" } as const;
  for (const mode of ["raw", "smart"] as const) {
    const uncapped = resolveColumnTool({ typeContract: contract }, { mode });
    assert.ok(uncapped);
    assert.equal(textCapOf(uncapped), null);
    for (const enforced of [true, false]) {
      const typeContract = { ...contract, max_chars: 5, enforced };
      const tool = resolveColumnTool({ typeContract }, { mode });
      assert.ok(tool);
      assert.deepEqual(textCapOf(tool), { max: 5, hard: enforced });
    }
  }
});
