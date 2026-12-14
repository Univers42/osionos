// The Explorer's machine list refreshes on its own: quickly while a machine is not ready, slowly once
// all are, at once on window focus, and never again after the Explorer unmounts.
import assert from "node:assert/strict";
import test from "node:test";

import type { LocalMachine } from "../../src/features/machines/model/localMachines.ts";
import { startMachinePolling, unservedKind, type MachineListAnswer, type MachineListUpdate } from "../../src/features/machines/model/machinePolling.ts";

const machine = (state: LocalMachine["state"]): LocalMachine => ({ id: "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b", label: "Studio", state, route: null, routes: ["LAN"], notes: [] });

function harness(answers: Array<MachineListAnswer | Promise<MachineListAnswer>>) {
  const timers: Array<{ run: () => void; ms: number; cancelled: boolean }> = [];
  const published: MachineListUpdate[] = [];
  let focus: (() => void) | null = null;
  let loads = 0;
  const poller = startMachinePolling({
    load: async () => answers[Math.min(loads++, answers.length - 1)],
    publish: (update) => published.push(update),
    schedule: (run, ms) => {
      const timer = { run, ms, cancelled: false };
      timers.push(timer);
      return () => { timer.cancelled = true; };
    },
    onFocus: (run) => {
      focus = run;
      return () => { focus = null; };
    },
  });
  return { poller, timers, published, focus: () => focus, loads: () => loads };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test("polls every 5 s while a machine is not ready and every 30 s once all are", async () => {
  const h = harness([{ kind: "ok", machines: [machine("connecting")] }, { kind: "ok", machines: [machine("ready")] }]);
  await settle();
  assert.deepEqual(h.published, [{ served: true, machines: [machine("connecting")] }]);
  assert.equal(h.timers.at(-1)?.ms, 5_000);
  h.timers.at(-1)?.run();
  await settle();
  assert.deepEqual(h.published.at(-1), { served: true, machines: [machine("ready")] });
  assert.equal(h.timers.at(-1)?.ms, 30_000);
  h.poller.stop();
});

test("window focus refreshes at once and drops the pending timer", async () => {
  const h = harness([{ kind: "ok", machines: [] }]);
  await settle();
  const pending = h.timers.at(-1);
  h.focus()?.();
  await settle();
  assert.equal(pending?.cancelled, true);
  assert.equal(h.loads(), 2);
  assert.equal(h.timers.filter((timer) => !timer.cancelled).length, 1);
  h.poller.stop();
});

test("stopping cancels the timer, drops the focus listener, and ignores a load still in flight", async () => {
  let resolveLate: (answer: MachineListAnswer) => void = () => {};
  const h = harness([{ kind: "ok", machines: [] }, new Promise<MachineListAnswer>((resolve) => { resolveLate = resolve; })]);
  await settle();
  void h.poller.refresh();
  h.poller.stop();
  resolveLate({ kind: "ok", machines: [machine("ready")] });
  await settle();
  assert.equal(h.published.length, 1);
  assert.equal(h.focus(), null);
  assert.equal(h.timers.every((timer) => timer.cancelled), true);
});

test("a desktop that does not serve machines publishes none and stops asking", async () => {
  const h = harness([{ kind: "disabled" }]);
  await settle();
  assert.deepEqual(h.published, [{ served: false, machines: [] }]);
  assert.equal(h.timers.length, 0);
  h.poller.stop();
});

test("F18: a capability read that cannot say asks again later, only a false stops the poll", async () => {
  assert.equal(unservedKind(true), null);
  const unknown = harness([{ kind: unservedKind(null) ?? "ok", machines: [] } as MachineListAnswer]);
  await settle();
  assert.deepEqual(unknown.published, []);
  assert.equal(unknown.timers.at(-1)?.cancelled, false, "rescheduled");
  unknown.poller.stop();
  const off = harness([{ kind: unservedKind(false) ?? "ok", machines: [] } as MachineListAnswer]);
  await settle();
  assert.deepEqual(off.published, [{ served: false, machines: [] }]);
  assert.equal(off.timers.length, 0, "stopped");
  off.poller.stop();
});

test("a failed load keeps the last list and asks again", async () => {
  const h = harness([{ kind: "ok", machines: [machine("offline")] }, { kind: "error" }]);
  await settle();
  h.timers.at(-1)?.run();
  await settle();
  assert.equal(h.published.length, 1);
  assert.equal(h.timers.at(-1)?.ms, 5_000);
  assert.equal(h.timers.at(-1)?.cancelled, false);
  h.poller.stop();
});

test("an older answer never overwrites a newer one", async () => {
  let resolveOld: (answer: MachineListAnswer) => void = () => {};
  const h = harness([
    new Promise<MachineListAnswer>((resolve) => { resolveOld = resolve; }),
    { kind: "ok", machines: [machine("ready")] },
  ]);
  void h.poller.refresh();
  await settle();
  resolveOld({ kind: "ok", machines: [machine("offline")] });
  await settle();
  assert.deepEqual(h.published, [{ served: true, machines: [machine("ready")] }]);
  assert.equal(h.timers.filter((timer) => !timer.cancelled).length, 1);
  h.poller.stop();
});
