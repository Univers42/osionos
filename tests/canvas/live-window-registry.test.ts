/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-window-registry.test.ts                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from 'node:assert/strict';
import test from 'node:test';

import { liveWindowRegistry as registry } from '../../src/shared/notion-database-sys/src/store/live/liveWindowRegistry.ts';

test('registration and removal notify subscribers and respect adapter ownership', () => {
  const id = 'baas:db:tasks';
  const ref = { dbId: 'db', table: 'tasks' };
  let updates = 0;
  const unsubscribe = registry.subscribe(() => { updates++; });
  assert.equal(registry.get(id), undefined);
  registry.set(id, ref);
  assert.equal(registry.get(id), ref);
  registry.remove(id, { ...ref });
  assert.equal(registry.get(id), ref);
  registry.remove(id, ref);
  assert.equal(registry.get(id), undefined);
  assert.equal(updates, 2);
  unsubscribe();
  registry.set(id, ref);
  registry.remove(id);
  assert.equal(updates, 2);
});

test('editing follows one table across remounts until Show all rows', () => {
  const id = 'baas:db:events';
  const ref = { dbId: 'db', table: 'events' };
  registry.set(id, ref);
  registry.edit(id, '13,012,345');
  registry.remove(id);
  assert.equal(registry.editingTotal(id), undefined);
  registry.set(id, { ...ref });
  assert.equal(registry.editingTotal(id), '13,012,345');
  registry.edit(id);
  assert.equal(registry.editingTotal(id), undefined);
  registry.remove(id);
});

test('late preload cannot resurrect an unmounted adapter and resubscription restores it', () => {
  const id = 'baas:db:late';
  const ref = { dbId: 'db', table: 'late' };
  const stop = registry.track(id, ref, () => {});
  stop();
  registry.set(id, ref);
  assert.equal(registry.get(id), undefined);
  const close = registry.track(id, ref, () => {});
  assert.equal(registry.get(id), ref);
  close();
  assert.equal(registry.get(id), undefined);
});
