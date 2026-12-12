/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   window-outside-changes.test.ts                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from 'node:assert/strict';
import test from 'node:test';

import { watchOutsideChanges } from '../../src/shared/notion-database-sys/src/store/window/outsideChanges.ts';

function setup(tokens: (string | undefined | Error)[]) {
  const state = { clock: 100, wrote: 0, reloads: 0 };
  const watch = watchOutsideChanges({
    ask: async () => {
      const next = tokens.shift();
      if (next instanceof Error) throw next;
      return next;
    },
    wroteAt: () => state.wrote,
    onOutsideChange: () => { state.reloads += 1; },
    now: () => state.clock,
  });
  const poll = async () => { state.clock += 2000; await watch.poll(); };
  return { state, watch, poll };
}

test('an unchanged token never reloads, and one outside write reloads exactly once', async () => {
  const { state, poll } = setup(['a', 'a', 'a', 'b', 'b', 'b']);
  for (let i = 0; i < 3; i += 1) await poll();
  assert.equal(state.reloads, 0);
  await poll();
  assert.equal(state.reloads, 1);
  await poll();
  await poll();
  assert.equal(state.reloads, 1);
});

test('a token moved by this window\'s own write is adopted without a reload', async () => {
  const { state, poll } = setup(['a', 'b', 'b', 'c']);
  await poll();
  state.wrote = state.clock + 500;
  await poll();
  await poll();
  assert.equal(state.reloads, 0);
  await poll();
  assert.equal(state.reloads, 1);
});

test('a refused or failing ask ends the watch and nothing reloads afterwards', async () => {
  for (const first of [undefined, new Error('unsupported')]) {
    const { state, watch, poll } = setup(['a', first, 'b']);
    await poll();
    await poll();
    assert.equal(watch.stopped, true);
    await poll();
    assert.equal(state.reloads, 0);
  }
});

test('a stopped watch does not reload on an answer that arrives late', async () => {
  const { state, watch, poll } = setup(['a', 'b']);
  await poll();
  const late = poll();
  watch.stop();
  await late;
  assert.equal(state.reloads, 0);
});
