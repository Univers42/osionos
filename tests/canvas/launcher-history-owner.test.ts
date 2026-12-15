/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-history-owner.test.ts                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Whose browsing history main records (ADR 0114 LS12, LS15): the signed-in user's, nobody's
// when signed out, and a signed-out account's file is deleted.

import assert from "node:assert/strict";
import test from "node:test";

import { followHistoryOwner, type HistoryOwner } from "../../src/widgets/top-bar/model/launcher/historyOwner.ts";
import type { SiteHistoryBridge } from "../../src/shared/lib/webTab/historyBridge.ts";

function fakeStore(initial: HistoryOwner) {
  let state = initial;
  const listeners = new Set<(next: HistoryOwner, prev: HistoryOwner) => void>();
  return {
    getState: () => state,
    subscribe: (listener: (next: HistoryOwner, prev: HistoryOwner) => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    set: (next: HistoryOwner) => {
      const prev = state;
      state = next;
      listeners.forEach((listener) => listener(next, prev));
    },
  };
}

function fakeBridge() {
  const calls: string[] = [];
  const bridge: SiteHistoryBridge = {
    snapshot: async () => [],
    onVisit: () => () => undefined,
    clear: async () => undefined,
    user: async (id) => { calls.push(`user:${id}`); return true; },
    forget: async (id) => { calls.push(`forget:${id}`); },
  };
  return { bridge, calls };
}

const owner = (activeUserId: string, ...ids: string[]): HistoryOwner =>
  ({ activeUserId, sessions: Object.fromEntries(ids.map((id) => [id, {}])) });

test("LS12: main records for the user signed in when the app starts", () => {
  const fake = fakeBridge();
  followHistoryOwner(fake.bridge, fakeStore(owner("u1", "u1")));
  assert.deepEqual(fake.calls, ["user:u1"]);
});

test("LS12: no signed-in user means main records nothing", () => {
  const fake = fakeBridge();
  followHistoryOwner(fake.bridge, fakeStore(owner("")));
  assert.deepEqual(fake.calls, ["user:null"]);
});

test("LS12: switching account moves the history to that user, once", () => {
  const fake = fakeBridge();
  const store = fakeStore(owner("u1", "u1", "u2"));
  followHistoryOwner(fake.bridge, store);
  store.set(owner("u2", "u1", "u2"));
  store.set(owner("u2", "u1", "u2"));
  assert.deepEqual(fake.calls, ["user:u1", "user:u2"]);
});

test("LS15: signing an account out deletes its file", () => {
  const fake = fakeBridge();
  const store = fakeStore(owner("u1", "u1", "u2"));
  followHistoryOwner(fake.bridge, store);
  store.set(owner("u2", "u2"));
  store.set(owner("", ""));
  assert.deepEqual(fake.calls, ["user:u1", "user:u2", "forget:u1", "user:null", "forget:u2"]);
});

test("LS14: no bridge (web, remote profile) follows nobody, and stopping unsubscribes", () => {
  const store = fakeStore(owner("u1", "u1"));
  followHistoryOwner(null, store)();
  const fake = fakeBridge();
  const stop = followHistoryOwner(fake.bridge, store);
  stop();
  store.set(owner("u2", "u2"));
  assert.deepEqual(fake.calls, ["user:u1"]);
});
