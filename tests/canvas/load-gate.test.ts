/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   load-gate.test.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { createLoadGate } from "../../src/shared/lib/load-gate/loadGate.ts";

test("at most `limit` run at once, and the rest are admitted in arrival order", () => {
  const gate = createLoadGate(2);
  const started: number[] = [];
  const leave = [0, 1, 2, 3, 4].map((n) => gate.enter(() => started.push(n)));
  assert.deepEqual(started, [0, 1]);
  leave[1]?.();
  assert.deepEqual(started, [0, 1, 2]);
  leave[0]?.();
  leave[2]?.();
  assert.deepEqual(started, [0, 1, 2, 3, 4]);
});

test("someone who leaves the line is never started, and frees no turn", () => {
  const gate = createLoadGate(1);
  const started: string[] = [];
  const first = gate.enter(() => started.push("first"));
  const second = gate.enter(() => started.push("second"));
  gate.enter(() => started.push("third"));
  second();
  assert.deepEqual(started, ["first"]);
  first();
  assert.deepEqual(started, ["first", "third"]);
});

test("giving a turn back twice frees one turn, not two", () => {
  const gate = createLoadGate(1);
  const started: string[] = [];
  const first = gate.enter(() => started.push("a"));
  gate.enter(() => started.push("b"));
  gate.enter(() => started.push("c"));
  first();
  first();
  assert.deepEqual(started, ["a", "b"]);
});

test("a limit below one still lets one through", () => {
  const gate = createLoadGate(0);
  const started: number[] = [];
  gate.enter(() => started.push(1));
  gate.enter(() => started.push(2));
  assert.deepEqual(started, [1]);
});

test("ten thousand in line cost one step each to admit", () => {
  const gate = createLoadGate(4);
  let started = 0;
  const leave = Array.from({ length: 10_000 }, () => gate.enter(() => { started += 1; }));
  assert.equal(started, 4);
  const from = performance.now();
  for (const done of leave) done();
  assert.equal(started, 10_000);
  // Generous on purpose: a line that shifted an array would take seconds here, not milliseconds.
  assert.ok(performance.now() - from < 500);
});
