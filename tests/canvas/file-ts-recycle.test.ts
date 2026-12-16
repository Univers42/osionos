// WB74 (workbench amendment 4): after the first check and 2 s with no request in flight, the TS
// worker is recycled by the product, and the file keeps its markers without being checked again.
import assert from "node:assert/strict";
import test from "node:test";

import { createParker } from "../../src/editor-client/fileTsPark.ts";
import { RECYCLE_AFTER_MS, recycleKeepingMarkers, watchWorkerQuiet, type Schedule, type WorkerPort } from "../../src/editor-client/fileTsRecycle.ts";

function manualClock() {
  let next = 1;
  const timers = new Map<number, { run: () => void; ms: number }>();
  const schedule: Schedule = {
    set: (run, ms) => {
      timers.set(next, { run, ms });
      return next++;
    },
    clear: (handle) => void timers.delete(handle as number),
  };
  const fire = () => {
    const due = [...timers.entries()];
    timers.clear();
    for (const [, timer] of due) timer.run();
  };
  return { schedule, timers, fire };
}

function fakeWorker() {
  const posted: unknown[] = [];
  let listener: ((event: { data: unknown }) => void) | null = null;
  const worker: WorkerPort = {
    postMessage: (message) => void posted.push(message),
    addEventListener: (_type, next) => {
      listener = next;
    },
  };
  const send = (data: unknown) => listener?.({ data });
  return { worker, posted, send, request: (req: number) => worker.postMessage({ vsWorker: 1, req, type: 0, method: "m", args: [] }), reply: (seq: number) => send({ vsWorker: 1, seq, type: 1 }) };
}

test("WB74: the quiet timer starts only once the first check is answered, and fires once", () => {
  const clock = manualClock();
  const port = fakeWorker();
  let quiet = 0;
  const watch = watchWorkerQuiet(port.worker, () => quiet++, clock.schedule);
  watch.edited();
  assert.equal(clock.timers.size, 0, "no check answered yet");
  port.request(1);
  port.request(2);
  port.reply(1);
  assert.equal(clock.timers.size, 0, "a request is still in flight");
  port.reply(2);
  assert.deepEqual([...clock.timers.values()].map((timer) => timer.ms), [RECYCLE_AFTER_MS]);
  assert.equal(RECYCLE_AFTER_MS, 2_000);
  clock.fire();
  assert.equal(quiet, 1);
  port.request(3);
  port.reply(3);
  assert.equal(clock.timers.size, 0, "a recycled worker is not recycled twice");
});

test("WB74: a new request cancels the quiet timer; its answer starts it again", () => {
  const clock = manualClock();
  const port = fakeWorker();
  let quiet = 0;
  watchWorkerQuiet(port.worker, () => quiet++, clock.schedule);
  port.request(1);
  port.reply(1);
  port.request(2);
  assert.equal(clock.timers.size, 0);
  port.reply(2);
  assert.equal(clock.timers.size, 1);
  clock.fire();
  assert.equal(quiet, 1);
});

test("WB74: only a request the page sends, answered, moves the timer", () => {
  const clock = manualClock();
  const port = fakeWorker();
  watchWorkerQuiet(port.worker, () => undefined, clock.schedule);
  port.request(1);
  port.reply(1);
  const first = [...clock.timers.keys()];
  port.worker.postMessage("-please-ignore-");
  port.send({ type: 0, req: 9 });
  port.reply(42);
  assert.deepEqual([...clock.timers.keys()], first, "a bootstrap message, a worker's own request and an unknown reply change nothing");
});

test("WB74/WB76: an edit restarts the timer after the first check, so the debounced check after it is never cut short; dispose stops it for good", () => {
  const clock = manualClock();
  const port = fakeWorker();
  let quiet = 0;
  const watch = watchWorkerQuiet(port.worker, () => quiet++, clock.schedule);
  port.request(1);
  port.reply(1);
  const before = [...clock.timers.keys()];
  watch.edited();
  assert.equal(clock.timers.size, 1);
  assert.notDeepEqual([...clock.timers.keys()], before, "the timer starts over");
  watch.dispose();
  assert.equal(clock.timers.size, 0);
  port.request(2);
  port.reply(2);
  assert.equal(clock.timers.size, 0);
  assert.equal(quiet, 0);
});

test("WB74: every message still reaches the worker as posted", () => {
  const port = fakeWorker();
  watchWorkerQuiet(port.worker, () => undefined, manualClock().schedule);
  port.request(7);
  port.worker.postMessage("-please-ignore-");
  assert.deepEqual(port.posted, [{ vsWorker: 1, req: 7, type: 0, method: "m", args: [] }, "-please-ignore-"]);
});

test("WB74/WB76: the recycle restarts the TS service with the model unattached and puts its markers back", () => {
  type Model = { name: string; attached: boolean };
  const shown: Model = { name: "a.ts", attached: true };
  const other: Model = { name: "b.js", attached: false };
  const markers = new Map<string, unknown[]>([["a.ts typescript", [{ message: "x" }]], ["b.js javascript", []]]);
  const calls: string[] = [];
  const options = (label: string) => {
    let current: object = { onlyVisible: true };
    return {
      getDiagnosticsOptions: () => current,
      // What Monaco 0.56 does on onDidChange: stop the worker, clear the owner's markers, and
      // validate again every model that says it is attached.
      setDiagnosticsOptions: (next: object) => {
        current = next;
        calls.push(`restart ${label}`);
        for (const model of [shown, other]) {
          markers.set(`${model.name} ${label}`, []);
          if (model.attached) calls.push(`validate ${model.name}`);
        }
      },
    };
  };
  recycleKeepingMarkers({
    models: () => [shown, other],
    markers: {
      read: (model, owner) => markers.get(`${model.name} ${owner}`) ?? [],
      write: (model, owner, list) => {
        calls.push(`write ${model.name} ${owner}`);
        markers.set(`${model.name} ${owner}`, [...list]);
      },
    },
    defaults: [options("typescript"), options("javascript")],
    unattached: (models, run) => {
      for (const model of models) model.attached = false;
      try {
        run();
      } finally {
        shown.attached = true;
      }
    },
  });
  assert.deepEqual(calls, ["restart typescript", "restart javascript", "write a.ts typescript"]);
  assert.deepEqual(markers.get("a.ts typescript"), [{ message: "x" }]);
  assert.equal(shown.attached, true);
});

function recyclingFrame() {
  const model = { getLanguageId: () => "typescript" };
  const clock = manualClock();
  const fake = fakeWorker();
  const starts = new Set<() => void>();
  let alive = true;
  const start = () => {
    starts.forEach((notify) => notify());
    alive = true;
  };
  const markers = { read: () => [], write: () => undefined };
  const recycle = () => recycleKeepingMarkers({
    models: () => [model], markers,
    unattached: (_, run) => run(),
    defaults: [{ getDiagnosticsOptions: () => ({}), setDiagnosticsOptions: () => queueMicrotask(start) }],
  });
  const quiet = watchWorkerQuiet(fake.worker, recycle, clock.schedule);
  fake.request(1);
  fake.reply(1);
  const parker = createParker({
    editor: {
      getModel: () => model, setModel: () => undefined, saveViewState: () => null,
      restoreViewState: () => undefined, onDidDispose: () => undefined,
    },
    markers, defaults: [],
    cancelRecycle: quiet.dispose,
    watchEditorStarts: (notify) => {
      starts.add(notify);
      return () => starts.delete(notify);
    },
    stopEditorWorker: () => { alive = false; },
  });
  return { parker, clock, start, alive: () => alive, watching: () => starts.size };
}

test("WB63/WB74: editor work queued by recycle cannot keep a worker alive after park", async () => {
  const frame = recyclingFrame();
  frame.clock.fire();
  assert.equal(frame.parker.park(), true);
  assert.equal(frame.alive(), false);
  await Promise.resolve();
  assert.equal(frame.alive(), true);
  await Promise.resolve();
  assert.equal(frame.alive(), false);
  frame.parker.unpark();
  assert.equal(frame.watching(), 0);
  frame.start();
  await Promise.resolve();
  assert.equal(frame.alive(), true);
});

test("WB63/WB74: parking before the quiet deadline cancels the pending recycle", () => {
  const frame = recyclingFrame();
  assert.equal(frame.clock.timers.size, 1);
  assert.equal(frame.parker.park(), true);
  assert.equal(frame.clock.timers.size, 0);
  assert.equal(frame.alive(), false);
});
