/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-key-buffer.test.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// The early-key buffer: list keys held before the lazy list mounts (LC2).

import assert from "node:assert/strict";
import test from "node:test";

import { createKeyBuffer, isListKey, type LauncherKey } from "../../src/widgets/top-bar/model/launcherKeyBuffer.ts";

const press = (key: string, shiftKey = false) => ({ key, shiftKey });

test("LC2: early keys replay in order, one per call, against the live input value", () => {
  const buffer = createKeyBuffer();
  const input = { value: "" };
  const seen: Array<[string, string]> = [];
  const handler = (event: LauncherKey) => seen.push([event.key, event.currentTarget.value]);
  buffer.push(press("ArrowDown"));
  buffer.push(press("Tab", true));
  input.value = "typed after the keys";
  assert.equal(buffer.replayOne(handler, input), 1);
  assert.equal(buffer.replayOne(handler, input), 0);
  assert.deepEqual(seen, [["ArrowDown", "typed after the keys"], ["Tab", "typed after the keys"]]);
});

test("keeps the keys while no handler is mounted", () => {
  const buffer = createKeyBuffer();
  buffer.push(press("Enter"));
  assert.equal(buffer.replayOne(null, { value: "" }), 1);
  assert.equal(buffer.size(), 1);
});

test("bounds the backlog and clears", () => {
  const buffer = createKeyBuffer();
  for (let i = 0; i < 40; i += 1) buffer.push(press("ArrowDown"));
  assert.equal(buffer.size(), 16);
  buffer.clear();
  assert.equal(buffer.size(), 0);
});

test("holds only the list's keys, never a modified chord", () => {
  const base = { ctrlKey: false, metaKey: false, altKey: false };
  for (const key of ["Tab", "Enter", "ArrowUp", "ArrowDown", "Home", "End"]) assert.equal(isListKey({ key, ...base }), true);
  assert.equal(isListKey({ key: "a", ...base }), false);
  assert.equal(isListKey({ key: "Enter", ...base, metaKey: true }), false);
});
