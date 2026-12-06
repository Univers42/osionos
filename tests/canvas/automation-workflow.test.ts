/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   automation-workflow.test.ts                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// H5 workflows: an automation is an ordered list of registry command ids. Unknown
// ids are dropped at load with a notice (ruling HC38); a destructive step runs only
// after a confirm, and a refused confirm stops the rest (ruling HC39).

import assert from "node:assert/strict";
import test from "node:test";

import { cleanAutomations, runWorkflow, startAutomation, validateWorkflowSteps } from "../../src/features/automations/model/workflow.ts";

const known = new Set(["duplicate", "delete", "heading1"]);
const isKnown = (id: string) => known.has(id);

test("unknown and malformed steps are dropped and named", () => {
  const { actions, dropped } = validateWorkflowSteps([
    { type: "run_command", commandId: "duplicate" },
    { type: "run_command", commandId: "rm -rf" },
    { type: "shell", commandId: "heading1" },
    null,
    { type: "run_command", commandId: "heading1" },
  ], isKnown);
  assert.deepEqual(actions.map((a) => a.commandId), ["duplicate", "heading1"]);
  assert.deepEqual(dropped, ["rm -rf", "(malformed step)", "(malformed step)"]);
});

function step(id: string, log: string[], extra: { destructive?: boolean; enabled?: () => boolean } = {}) {
  return { id, title: id, category: "t", run: () => { log.push(id); }, ...extra };
}

test("steps run in order; a destructive one asks first", async () => {
  const log: string[] = [];
  const asked: string[] = [];
  const result = await runWorkflow([step("duplicate", log), step("delete", log, { destructive: true }), step("heading1", log)], {} as never, async (c) => { asked.push(c.id); return true; });
  assert.deepEqual(log, ["duplicate", "delete", "heading1"]);
  assert.deepEqual(asked, ["delete"]);
  assert.deepEqual(result, { ran: 3, stopped: false });
});

test("a refused confirm stops the workflow before the destructive step", async () => {
  const log: string[] = [];
  const result = await runWorkflow([step("duplicate", log), step("delete", log, { destructive: true }), step("heading1", log)], {} as never, async () => false);
  assert.deepEqual(log, ["duplicate"]);
  assert.deepEqual(result, { ran: 1, stopped: true });
});

test("a step whose guard says no is skipped, the rest still run", async () => {
  const log: string[] = [];
  await runWorkflow([step("duplicate", log, { enabled: () => false }), step("heading1", log)], {} as never, async () => true);
  assert.deepEqual(log, ["heading1"]);
});

test("one step runs as before (no confirm); a refused first guard leaves the key native", () => {
  const log: string[] = [];
  let started = 0;
  let asked = 0;
  const confirm = async () => { asked += 1; return true; };
  assert.equal(startAutomation([step("delete", log, { destructive: true })], {} as never, confirm, () => { started += 1; }), true);
  assert.deepEqual(log, ["delete"]);
  assert.equal(asked, 0);
  assert.equal(startAutomation([step("duplicate", log, { enabled: () => false }), step("heading1", log)], {} as never, confirm, () => { started += 1; }), false);
  assert.equal(startAutomation([], {} as never, confirm, () => { started += 1; }), false);
  assert.equal(started, 1);
});

test("several steps start the workflow after the key is claimed", async () => {
  const log: string[] = [];
  const order: string[] = [];
  const handled = startAutomation([step("duplicate", log), step("heading1", log)], {} as never, async () => true, () => { order.push("claimed"); });
  assert.equal(handled, true);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(order, ["claimed"]);
  assert.deepEqual(log, ["duplicate", "heading1"]);
});

test("stored automations lose unknown steps; one with no step left is dropped whole", () => {
  const trigger = { type: "keyboard", combo: "", when: "always" };
  const { automations, dropped } = cleanAutomations([
    { id: "a", name: "Tidy", enabled: true, trigger, actions: [{ type: "run_command", commandId: "duplicate" }, { type: "run_command", commandId: "gone" }] },
    { id: "b", name: "Ghost", enabled: true, trigger, actions: [{ type: "run_command", commandId: "gone" }] },
    "junk",
  ], isKnown);
  assert.deepEqual(automations.map((a) => [a.id, a.actions.map((x) => x.commandId)]), [["a", ["duplicate"]]]);
  assert.deepEqual(dropped, ["gone", "gone", "(malformed automation)"]);
});
