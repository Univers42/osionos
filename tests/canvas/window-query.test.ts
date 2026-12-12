/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   window-query.test.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  decodeWindowResponse,
  getCellTag,
  type WindowResponse,
} from '../../src/shared/notion-database-sys/src/store/window/windowQuery.ts';

test('decodes a 256 x 32 mixed block preserving exact strings, numbers, NULLs, empty strings and tags', () => {
  const cols = Array.from({ length: 32 }, (_, c) => ({
    name: `col_${c}`,
    type: c === 0 ? 'bigint' : c === 1 ? 'decimal' : c === 2 ? 'float' : 'text',
  }));

  const nineteenDigitInt = '9223372036854775807';
  const exactDecimal = '12345678901234567890.001234567890';
  const floatVal = 3.141592653589793;

  const rows = Array.from({ length: 256 }, (_, r) =>
    Array.from({ length: 32 }, (__, c) => {
      if (c === 0) return r === 0 ? nineteenDigitInt : String(1_000_000_000_000_000_000n + BigInt(r));
      if (c === 1) return exactDecimal;
      if (c === 2) return r === 1 ? null : floatVal;
      if (c === 3) return r === 2 ? null : '';
      if (c === 4) return r % 2 === 0;
      return `r${r}c${c}`;
    }),
  );

  const response: WindowResponse = {
    cols,
    rows,
    tags: [
      [1, 2, 'nan'],
      [5, 3, 'trunc:8192'],
      [7, 5, 'badutf8'],
    ],
    first_key: 'cursor:first',
    last_key: 'cursor:last',
    has_more: true,
    count: { n: 10_000_000, exact: false },
  };

  const block = decodeWindowResponse(response);
  assert.equal(block.rowCount, 256);
  assert.equal(block.colCount, 32);
  assert.equal(block.firstKey, 'cursor:first');
  assert.equal(block.lastKey, 'cursor:last');
  assert.equal(block.hasMore, true);
  assert.deepEqual(block.count, { n: 10_000_000, exact: false });

  // Exact types arrive as strings and stay strings (no precision loss).
  assert.equal(typeof block.rows[0][0], 'string');
  assert.equal(block.rows[0][0], nineteenDigitInt);
  assert.equal(block.rows[0][1], exactDecimal);
  // JSON numbers stay numbers without rounding.
  assert.equal(block.rows[0][2], floatVal);
  // NULL vs empty string stay distinct.
  assert.equal(block.rows[2][3], null);
  assert.equal(block.rows[3][3], '');
  // Tags resolve in O(1) for tagged cells and return undefined otherwise.
  assert.equal(getCellTag(block, 1, 2), 'nan');
  assert.equal(getCellTag(block, 5, 3), 'trunc:8192');
  assert.equal(getCellTag(block, 7, 5), 'badutf8');
  assert.equal(getCellTag(block, 0, 0), undefined);
  assert.equal(getCellTag(block, -1, 0), undefined);
});
