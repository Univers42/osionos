/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   windowed-cell-text.test.ts                         :+:      :+:    :+:   */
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
  cellTitle, rightAligned, windowedCellText,
} from '../../src/shared/notion-database-sys/src/components/views/windowed/windowedCellText.ts';

test('wire text retains precision, scale, dates and empty strings', () => {
  assert.equal(windowedCellText(null, undefined, 'text'), 'NULL');
  assert.equal(windowedCellText('', undefined, 'text'), '');
  assert.equal(windowedCellText('9223372036854775807', undefined, 'bigint'), '9223372036854775807');
  assert.equal(windowedCellText('0.10', undefined, 'decimal'), '0.10');
  assert.equal(windowedCellText('2026-04-04', undefined, 'date'), '2026-04-04');
  assert.equal(windowedCellText(12.5, undefined, 'real'), '12.5');
  assert.equal(windowedCellText(true, undefined, 'boolean'), 'true');
  assert.equal(windowedCellText(false, undefined, 'boolean'), 'false');
  assert.ok(rightAligned('0.10', 'decimal(8,2)'));
  assert.ok(rightAligned(123, 'unknown'));
  assert.equal(rightAligned('123', 'text'), false);
});

test('tags distinguish binary, invalid UTF-8, cuts and non-finite numbers', () => {
  assert.equal(windowedCellText('00ff', 'bytes', 'blob'), '⟨binary⟩ 00ff');
  assert.equal(windowedCellText('ff', 'badutf8', 'text'), '⚠ ff');
  assert.equal(cellTitle('badutf8'), 'not valid UTF-8, shown as hex');
  assert.equal(windowedCellText('part', 'trunc:123', 'text'), 'part…');
  assert.equal(cellTitle('trunc:123'), '123 bytes, cut for display');
  assert.equal(windowedCellText(null, 'nan', 'real'), 'NaN');
  assert.equal(windowedCellText(null, 'inf', 'real'), 'Infinity');
  assert.equal(windowedCellText(null, '-inf', 'real'), '-Infinity');
});
