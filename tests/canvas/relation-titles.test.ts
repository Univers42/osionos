/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   relation-titles.test.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from 'node:assert/strict';
import test from 'node:test';

import type { DecodedWindowBlock } from '../../src/shared/notion-database-sys/src/store/window/windowQuery.ts';
import { createRelationTitles } from '../../src/shared/notion-database-sys/src/store/window/relationTitles.ts';
import { windowedCellText } from '../../src/shared/notion-database-sys/src/components/views/windowed/windowedCellText.ts';

const mount = { dbId: 'sakila', table: 'customer' };
const id = 'baas:sakila:customer';
const keys = (count: number) => Array.from({ length: count }, (_, i) => String(i));
const flush = () => new Promise<void>(resolve => setImmediate(resolve));

function block(...values: (number | null)[]): DecodedWindowBlock {
  return {
    cols: [{ name: 'customer_id', type: 'integer' }], rows: values.map(value => [value]),
    rowCount: values.length, colCount: 1, tagsByCell: new Map(), firstKey: null, lastKey: null, hasMore: false,
  };
}

test('two blocks share one lookup and cached hits and misses need no repeat request', async () => {
  const calls: string[][] = [];
  const titles = createRelationTitles(async (_, batch) => {
    calls.push(batch);
    return new Map([['1', 'Mary']]);
  });
  const target = titles.target(id, mount);
  let changes = 0;
  const unsubscribe = titles.subscribe(() => changes++);
  const first = block(1, null, 2);
  target.wantBlock(first, 0);
  target.wantBlock(block(2, 3), 0);
  target.wantBlock(first, 0);
  await flush();
  assert.equal(target.title('1'), 'Mary');
  assert.equal(target.title('2'), null);
  const version = target.version('1');
  assert.ok(version > 0);
  target.want(['1', '3']);
  await flush();
  assert.deepEqual(calls, [['1', '2', '3']]);
  assert.equal(changes, 1);
  unsubscribe();
  target.want(['4']);
  await flush();
  assert.equal(target.version('1'), version);
  assert.equal(changes, 1);
});

test('the same key in different databases resolves independently', async () => {
  const titles = createRelationTitles(async target => new Map([['7', target.dbId]]));
  const first = titles.target(id, mount);
  const second = titles.target('baas:archive:customer', { ...mount, dbId: 'archive' });
  first.want(['7']);
  second.want(['7']);
  await flush();
  assert.equal(first.title('7'), 'sakila');
  assert.equal(second.title('7'), 'archive');
});

test('2500 relation keys split into three bounded batches', async () => {
  const sizes: number[] = [];
  const titles = createRelationTitles(async (_, batch) => {
    sizes.push(batch.length);
    return new Map<string, string>();
  });
  titles.target(id, mount).want(keys(2500));
  await flush();
  assert.deepEqual(sizes, [1000, 1000, 500]);
});

test('failed keys stay pending and get exactly one retry after five seconds', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const calls: string[][] = [];
  const titles = createRelationTitles(async (_, batch) => {
    calls.push(batch);
    throw new Error('offline');
  });
  const target = titles.target(id, mount);
  target.want(['7']);
  await flush();
  target.want(['7']);
  t.mock.timers.tick(4999);
  await flush();
  assert.equal(calls.length, 1);
  assert.equal(target.title('7'), undefined);
  t.mock.timers.tick(1);
  await flush();
  t.mock.timers.tick(10000);
  await flush();
  assert.deepEqual(calls, [['7'], ['7']]);
  assert.equal(target.title('7'), undefined);
});

test('crossing 50000 cached keys drops the oldest half', async () => {
  const titles = createRelationTitles(async () => new Map<string, string>());
  const target = titles.target(id, mount);
  target.want(keys(50000));
  await flush();
  assert.equal(target.title('0'), null);
  target.want(['50000']);
  await flush();
  assert.equal(target.title('24999'), undefined);
  assert.equal(target.title('25001'), null);
  assert.equal(target.title('50000'), null);
});

test('Raw keeps the original key, null and blank', () => {
  assert.equal(windowedCellText('0007', undefined, 'integer'), '0007');
  assert.equal(windowedCellText(null, undefined, 'integer'), 'NULL');
  assert.equal(windowedCellText('', undefined, 'text'), '');
});

const property = { id: 'customer_id', name: 'Customer', type: 'relation', nativeType: 'SMALLINT' } as const;

test('Smart relation chip changes from key to title and identifies missing rows', async () => {
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { createDatabaseStore } = await import('../../src/shared/notion-database-sys/src/store/useDatabaseStore.ts');
  const { prepareCell } = await import('../../src/shared/notion-database-sys/src/components/views/windowed/WindowedCellEditor.tsx');
  const titles = createRelationTitles(async () => new Map([['7', 'Mary']]));
  const target = titles.target(id, mount);
  const cell = prepareCell('baas:sakila:payment', createDatabaseStore(), property, undefined, target);
  target.want(['7', '8']);
  assert.match(renderToStaticMarkup(cell.render(7)), />7</);
  await flush();
  assert.match(renderToStaticMarkup(cell.render(7)), />Mary</);
  assert.match(renderToStaticMarkup(cell.render(8)), /title="no row with this key in customer"/);
});

test('windowed header shows relation icon, mapped name and native type', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { WindowedHeader } = await import('../../src/shared/notion-database-sys/src/components/views/windowed/WindowedHeader.tsx');
  const markup = renderToStaticMarkup(createElement(WindowedHeader, {
    first: 0, offset: 0, columns: [{ name: property.id, type: 'integer', prop: property }],
  }));
  assert.match(markup, /lucide-external-link/);
  assert.match(markup, />Customer</);
  assert.match(markup, />SMALLINT</);
});
