/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   window-row-ops.test.ts                             :+:      :+:    :+:   */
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
import { mapLiveTable } from '../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts';
import { WindowEdits, rowIdentity } from '../../src/shared/notion-database-sys/src/store/window/windowEdits.ts';

function col(name: string, type: LiveColumnSchema['normalized_type'], nullable = true): LiveColumnSchema {
  return { name, native_type: type, normalized_type: type, nullable,
    default: null, enum_values: null, references: null, inferred: false };
}

const table: LiveTableSchema = {
  name: 'items', primary_key: ['code', 'id'],
  columns: [col('code', 'text'), col('id', 'integer'), col('name', 'text')],
};
const cols = [{ name: 'id', type: 'integer' }, { name: 'code', type: 'text' }];
const success = { status: 200, body: { affected_rows: 1 } };
const identity = ['007', '7'];
const unchanged = () => undefined;

function capture(schema = table) {
  const sent: Record<string, unknown>[] = [];
  const edits = new WindowEdits(schema, async op => { sent.push(op); return success; }, unchanged);
  return { edits, sent };
}

test('delete sends only typed declared key equalities in schema order', async () => {
  const single = capture({ ...table, primary_key: ['id'] });
  const composite = capture();
  for (const { edits } of [single, composite]) {
    const parts = rowIdentity(cols, edits.primaryKey, [7, '007'], unchanged);
    assert.equal(await edits.remove(parts), true);
  }
  assert.deepEqual(single.sent, [{ op: 'delete', filter: { id: 7 } }]);
  assert.deepEqual(composite.sent, [{ op: 'delete', filter: { code: '007', id: 7 } }]);
});

test('missing, NULL and tagged key parts never reach the router', async () => {
  const { edits, sent } = capture();
  await edits.remove(['007']);
  await edits.remove(rowIdentity(cols.slice(1), edits.primaryKey, ['007'], unchanged));
  await edits.remove(rowIdentity(cols, edits.primaryKey, [null, '007'], unchanged));
  await edits.remove(rowIdentity(cols, edits.primaryKey, [7, '007'], i => i === 1 ? 'trunc:50' : undefined));
  assert.deepEqual(sent, []);
});

test('delete rejects missing rows, multiple rows, absent counts and failed sends', async () => {
  const results = [{ affected_rows: 0 }, { rowCount: 2 }, {}];
  const edits = new WindowEdits(table, async () => {
    const body = results.shift();
    if (!body) throw new Error('network failed');
    return { status: 200, body };
  }, unchanged);
  for (const reason of [/no longer exists/, /2 rows deleted/, /Missing/, /network failed/]) {
    assert.equal(await edits.remove(identity), false);
    assert.match(edits.error() ?? '', reason);
  }
});

test('views and keyless tables send neither operation', async () => {
  for (const schema of [{ ...table, read_only: true }, { ...table, primary_key: [] }]) {
    const { edits, sent } = capture(schema);
    await edits.insert();
    await edits.remove(identity);
    assert.deepEqual(sent, []);
  }
});

test('a generated key needs no values: the insert uses the classic title fallback', async () => {
  const generated = { ...table, primary_key: ['id'] };
  const { edits, sent } = capture(generated);
  assert.deepEqual(edits.requiredOnInsert, []);
  assert.equal(await edits.insert(), true);
  const { titlePropertyId } = mapLiveTable(generated, 'db');
  assert.deepEqual(sent, [{ op: 'insert', data: { [titlePropertyId]: '' } }]);
  assert.equal(edits.rowAdded, true);
});

test('insert surfaces the router message verbatim', async () => {
  const message = 'NOT NULL constraint failed: items.qty';
  const required = { ...table, columns: [...table.columns, col('qty', 'integer', false)] };
  const edits = new WindowEdits(required, async () => ({ status: 400, body: { message } }), unchanged);
  assert.equal(await edits.insert({ code: 'a', id: '1', qty: '2' }), false);
  assert.equal(edits.error(), message);
  assert.equal(edits.rowAdded, false);
});

test('a key the engine does not generate is asked for, typed, and never sent empty', async () => {
  const text = { ...table, primary_key: ['code'], columns: [...table.columns, col('qty', 'integer', false)] };
  const { edits, sent } = capture(text);
  assert.deepEqual(edits.requiredOnInsert.map(column => column.name), ['code', 'qty']);
  assert.equal(await edits.insert(), false);
  assert.match(edits.error() ?? '', /Enter a value for code/);
  assert.equal(await edits.insert({ code: 'tt1', qty: 'many' }), false);
  assert.match(edits.error() ?? '', /valid integer value for qty/);
  assert.deepEqual(sent, []);
  assert.equal(await edits.insert({ code: 'tt1', qty: '3' }), true);
  assert.deepEqual(sent, [{ op: 'insert', data: { code: 'tt1', qty: 3 } }]);
  assert.deepEqual(capture().edits.requiredOnInsert.map(column => column.name), ['code', 'id']);
  const defaulted = { ...text, columns: text.columns.map(column => ({ ...column, default: "'x'" })) };
  assert.deepEqual(capture(defaulted).edits.requiredOnInsert, []);
});

test('delete drops only the deleted identity from the overlay', async () => {
  const { edits } = capture();
  const other = ['007', '8'];
  await edits.commit({ identity, column: 'name', text: 'first' });
  await edits.commit({ identity: other, column: 'name', text: 'second' });
  await edits.remove(identity);
  assert.equal(edits.snapshot(JSON.stringify(identity)), undefined);
  assert.equal(edits.overlay(JSON.stringify(other), 'name'), 'second');
});
