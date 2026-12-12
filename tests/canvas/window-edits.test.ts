/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   window-edits.test.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from 'node:assert/strict';
import test from 'node:test';

import type { LiveColumnSchema, LiveTableSchema } from '../../src/shared/notion-database-sys/src/store/live/liveTypes.ts';
import { WindowEdits, rowIdentity } from '../../src/shared/notion-database-sys/src/store/window/windowEdits.ts';

function col(name: string, type: LiveColumnSchema['normalized_type'], nullable = true): LiveColumnSchema {
  return { name, native_type: type, normalized_type: type, nullable,
    default: null, enum_values: null, references: null, inferred: false };
}

const table: LiveTableSchema = {
  name: 'items', primary_key: ['code', 'id'],
  columns: [col('code', 'text'), col('id', 'integer'), col('title', 'text', false),
    col('qty', 'integer'), col('big', 'bigint'), col('price', 'float'), col('ok', 'boolean'),
    col('day', 'date'), col('notes', 'text'), col('raw', 'json')],
};
const cols = [{ name: 'id', type: 'integer' }, { name: 'code', type: 'text' }];
const identity = ['007', '7'];
const key = JSON.stringify(identity);
const edit = { identity, column: 'title', text: 'updated' };
const untagged = () => undefined;
const success = { status: 200, body: { affected_rows: 1 } };

test('only complete untagged declared keys identify a row, in schema order', () => {
  const identify = (keys: string[]) => rowIdentity(cols, keys, [7, 'a:b,c'], untagged);
  assert.deepEqual(identify(['id']), ['7']);
  assert.deepEqual(identify(table.primary_key), ['a:b,c', '7']);
  assert.equal(identify([]), undefined);
  assert.equal(identify(['id', 'missing']), undefined);
  assert.equal(rowIdentity(cols, table.primary_key, [null, 'a'], untagged), undefined);
  assert.equal(rowIdentity(cols, table.primary_key, [7, 'a'], i => i === 1 ? 'trunc:50' : undefined), undefined);
});

test('the grid requires a declared key available in the window', () => {
  const edits = new WindowEdits(table, async () => success, untagged);
  assert.equal(edits.readOnlyReason(cols), undefined);
  assert.equal(edits.readOnlyReason(cols.slice(1)), 'no primary key');
  const keyless = new WindowEdits({ ...table, primary_key: [] }, async () => success, untagged);
  assert.equal(keyless.readOnlyReason(cols), 'no primary key');
});

test('updates use typed key equalities and exactly one typed value', async () => {
  const sent: Record<string, unknown>[] = [];
  const edits = new WindowEdits(table, async op => { sent.push(op); return success; }, untagged);
  const cases: [string, string, unknown][] = [
    ['title', 'hello', 'hello'], ['qty', '23', 23], ['big', '9007199254740993', '9007199254740993'],
    ['price', '1.25', 1.25], ['ok', 'false', false], ['day', '2026-02-01', '2026-02-01'],
    ['qty', '', null], ['title', '', ''], ['notes', '', null],
  ];
  for (const [column, text, value] of cases) {
    await edits.commit({ identity, column, text });
    const op = sent.shift();
    assert.ok(op?.idempotencyKey);
    assert.deepEqual(op, { op: 'update', filter: { code: '007', id: 7 }, data: { [column]: value },
      idempotencyKey: op.idempotencyKey });
    assert.equal(edits.overlay(key, column), value);
  }
  await edits.commit({ ...edit, identity: ['a:b,c', '7'] });
  assert.deepEqual(sent.shift()?.filter, { code: 'a:b,c', id: 7 });
});

test('invalid input, incomplete identity, keys, unsupported and tagged cells never send', async () => {
  let calls = 0;
  const edits = new WindowEdits(table, async () => { calls++; return success; }, untagged);
  await edits.commit({ ...edit, column: 'qty', text: 'abc' });
  assert.match(edits.error() ?? '', /integer/);
  await edits.commit({ ...edit, column: 'code' });
  await edits.commit({ ...edit, column: 'raw' });
  await edits.commit({ ...edit, identity: ['007'] });
  for (const tag of ['trunc:10', 'bytes', 'nan', 'inf', '-inf', 'badutf8'] as const) {
    await edits.commit({ ...edit, tag });
  }
  assert.equal(calls, 0);
});

test('failed edits roll back immediately after the response and success clears the error', async () => {
  const results = [{ affected_rows: 0 }, { rowCount: 2 }, {}, null, { rowCount: 1 }];
  const edits = new WindowEdits(table, async () => {
    const body = results.shift();
    if (!body) throw new Error('network failed');
    return { status: 200, body };
  }, untagged);
  for (const reason of [/no longer exists/, /2 rows changed/, /Missing/, /network failed/]) {
    const pending = edits.commit(edit);
    assert.equal(edits.overlay(key, 'title'), 'updated');
    await pending;
    assert.equal(edits.overlay(key, 'title'), undefined);
    assert.match(edits.error() ?? '', reason);
  }
  await edits.commit(edit);
  assert.equal(edits.error(), undefined);
  assert.equal(edits.overlay(key, 'title'), 'updated');
});

test('a refetch with reordered rows keeps the edit on its original identity', async () => {
  const edits = new WindowEdits(table, async () => success, untagged);
  const identify = (id: number) => rowIdentity(cols, table.primary_key, [id, '007'], untagged);
  const original = identify(7);
  assert.ok(original);
  await edits.commit({ ...edit, identity: original });
  const moved = [identify(8), identify(7)];
  assert.deepEqual(moved.map(parts => edits.overlay(JSON.stringify(parts), 'title')), [undefined, 'updated']);
});
