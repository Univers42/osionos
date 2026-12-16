/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   app-health-store.test.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import {
  APP_HEALTH_LABEL, appHealthSummary, checkAppHealth, connectAppHealth, hasAppHealth, useAppHealthStore, withAppHealthChange,
  type AppHealthBridge, type AppHealthEntry,
} from "../../src/features/marketplace/model/appHealth.ts";

const entry = (appId: string, endpointId: string, state: string) => ({ appId, endpointId, state }) as AppHealthEntry;

test("a change replaces one address's state, a removed address leaves, and an empty app leaves with it", () => {
  let byApp = withAppHealthChange({}, entry("a", "primary", "checking"));
  byApp = withAppHealthChange(byApp, entry("a", "e1", "down"));
  byApp = withAppHealthChange(byApp, entry("a", "primary", "up"));
  assert.deepEqual(byApp, { a: { primary: "up", e1: "down" } });
  byApp = withAppHealthChange(byApp, entry("a", "e1", "removed"));
  assert.deepEqual(byApp, { a: { primary: "up" } });
  assert.deepEqual(withAppHealthChange(byApp, entry("a", "primary", "removed")), {});
  // Not a state this page knows, or not an entry at all: nothing moves.
  assert.equal(withAppHealthChange(byApp, entry("a", "primary", "exploded")), byApp);
  assert.equal(withAppHealthChange(byApp, null as unknown as AppHealthEntry), byApp);
  assert.equal(withAppHealthChange(byApp, { appId: 4, endpointId: "x", state: "up" } as unknown as AppHealthEntry), byApp);
});

test("an app is up when any address answers; a moved address outranks a plain miss", () => {
  assert.equal(appHealthSummary(undefined), null);
  assert.equal(appHealthSummary({}), null);
  assert.equal(appHealthSummary({ primary: "down", e1: "up" }), "up");
  assert.equal(appHealthSummary({ primary: "down", e1: "address_changed" }), "address_changed");
  assert.equal(appHealthSummary({ primary: "down", e1: "refused_address" }), "refused_address");
  assert.equal(appHealthSummary({ primary: "down", e1: "checking" }), "checking");
  assert.equal(appHealthSummary({ primary: "down" }), "down");
  for (const state of ["checking", "up", "down", "address_changed", "refused_address"] as const) assert.ok(APP_HEALTH_LABEL[state].length > 0);
});

test("connecting reads the desktop's answers and follows them, once, and never asks for a check (AO24)", async () => {
  const calls: string[] = [];
  let tell: (change: AppHealthEntry) => void = () => {};
  const bridge: AppHealthBridge = {
    list: async () => { calls.push("list"); return [entry("a", "primary", "up"), entry("b", "primary", "down")]; },
    check: (appId) => { calls.push(`check ${appId}`); },
    onChange: (listener) => { calls.push("onChange"); tell = listener; return () => {}; },
  };
  const scope = { osionosDesktop: { appHealth: bridge } };
  assert.equal(connectAppHealth({}), false);
  assert.deepEqual([hasAppHealth({}), hasAppHealth(scope)], [false, true]);
  assert.equal(connectAppHealth(scope), true);
  assert.equal(connectAppHealth(scope), true);
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(calls.sort(), ["list", "onChange"]);
  assert.deepEqual(useAppHealthStore.getState().byApp, { a: { primary: "up" }, b: { primary: "down" } });
  tell(entry("b", "primary", "removed"));
  tell(entry("c", "primary", "checking"));
  assert.deepEqual(useAppHealthStore.getState().byApp, { a: { primary: "up" }, c: { primary: "checking" } });
  checkAppHealth("a", scope);
  checkAppHealth("a", {});
  assert.deepEqual(calls.filter((call) => call.startsWith("check")), ["check a"]);
});
