// WB46–WB48 (workbench amendment 1): a hidden TS/JS file frame parks its language worker and
// keeps its last markers, marked stale, until it is shown again and re-checked.
import assert from "node:assert/strict";
import test, { mock } from "node:test";

import {
  PARK_AFTER_MS,
  createParkTimer,
  createParker,
  frameShown,
  ignoreStoppedWorkerRejection,
  stopIdleEditorWorker,
  type ParkTarget,
} from "../../src/editor-client/fileTsPark.ts";

type FakeModel = { language: string; getLanguageId(): string };
type Call = string;

function fakeTarget(language = "typescript") {
  const calls: Call[] = [];
  const model: FakeModel = { language, getLanguageId: () => language };
  let attached: FakeModel | null = model;
  const disposeListeners: (() => void)[] = [];
  const markers = new Map<string, unknown[]>([["typescript", [{ message: "a" }, { message: "b" }]], ["json", [{ message: "j" }]]]);
  const options = (name: string) => {
    let current: object = { noSemanticValidation: false, onlyVisible: true };
    return {
      getDiagnosticsOptions: () => current,
      setDiagnosticsOptions: (next: object) => {
        calls.push(`options ${name}`);
        // What Monaco's DiagnosticsAdapter does on onDidChange: clears its owner's markers.
        markers.set("typescript", []);
        current = next;
      },
    };
  };
  const ts = options("ts");
  const js = options("js");
  const target: ParkTarget<FakeModel, string> = {
    editor: {
      getModel: () => attached,
      setModel: (next) => {
        calls.push(next ? "attach" : "detach");
        // Detaching under onlyVisible clears the TS owner's markers (Monaco 0.56 languageFeatures.js).
        if (!next) markers.set("typescript", []);
        attached = next;
      },
      saveViewState: () => {
        calls.push("save view");
        return "view";
      },
      restoreViewState: (state) => calls.push(`restore ${state}`),
      onDidDispose: (listener) => {
        disposeListeners.push(listener);
        return { dispose: () => undefined };
      },
    },
    markers: {
      read: (_model, owner) => markers.get(owner) ?? [],
      write: (_model, owner, list) => {
        calls.push(`write ${owner} ${list.length}`);
        markers.set(owner, list);
      },
    },
    defaults: [ts, js],
    stopEditorWorker: () => calls.push("stop editor worker"),
  };
  const disposeEditor = () => {
    calls.push("editor disposed");
    for (const listener of disposeListeners) listener();
  };
  return { calls, model, markers, target, attached: () => attached, ts, js, disposeEditor };
}

test("WB46: park saves the view, detaches the model and re-sets both defaults, which stops the worker", () => {
  const fake = fakeTarget();
  const parker = createParker(fake.target);
  assert.equal(parker.park(), true);
  assert.equal(fake.attached(), null);
  assert.deepEqual(fake.calls.slice(0, 4), ["save view", "detach", "options ts", "options js"]);
  assert.equal(parker.parked, true);
});

test("park also stops the frame's editor worker, after the model is detached; unpark leaves it to restart on demand", () => {
  const fake = fakeTarget();
  const parker = createParker(fake.target);
  parker.park();
  assert.ok(fake.calls.indexOf("stop editor worker") > fake.calls.indexOf("detach"));
  parker.unpark();
  assert.equal(fake.calls.filter((call) => call === "stop editor worker").length, 1);
});

// Monaco 0.56 editorWorkerService.js WorkerManager, as far as the idle stop reads it.
function fakeEditorWorkerService() {
  const manager = {
    disposed: 0,
    _lastWorkerUsedTime: Date.now(),
    _editorWorkerClient: { dispose: () => { manager.disposed += 1; } } as { dispose(): void } | null,
    _checkStopIdleWorker() {
      if (!this._editorWorkerClient) return;
      if (Date.now() - this._lastWorkerUsedTime > 5 * 60 * 1000) {
        this._editorWorkerClient.dispose();
        this._editorWorkerClient = null;
      }
    },
  };
  return { service: { _workerManager: manager }, manager };
}

test("stopIdleEditorWorker runs Monaco's own idle stop now, so the next request starts a new worker", () => {
  const { service, manager } = fakeEditorWorkerService();
  assert.equal(stopIdleEditorWorker(service), true);
  assert.equal(manager.disposed, 1);
  assert.equal(manager._editorWorkerClient, null);
  assert.equal(stopIdleEditorWorker(service), true);
  assert.equal(manager.disposed, 1);
});

test("stopIdleEditorWorker is a no-op on a Monaco without that idle stop", () => {
  assert.equal(stopIdleEditorWorker(null), false);
  assert.equal(stopIdleEditorWorker({}), false);
  assert.equal(stopIdleEditorWorker({ _workerManager: { _lastWorkerUsedTime: 1 } }), false);
  assert.equal(stopIdleEditorWorker({ _workerManager: { _checkStopIdleWorker: () => undefined } }), false);
});

test("WB46/WB56: the re-set options keep everything but onlyVisible as they were", () => {
  const fake = fakeTarget();
  createParker(fake.target).park();
  assert.deepEqual(fake.ts.getDiagnosticsOptions(), { noSemanticValidation: false, onlyVisible: true });
  assert.deepEqual(fake.js.getDiagnosticsOptions(), { noSemanticValidation: false, onlyVisible: true });
});

test("WB48: parked markers are kept: the TS owner's markers are written back after the worker stops", () => {
  const fake = fakeTarget();
  const parker = createParker(fake.target);
  parker.park();
  assert.equal(fake.markers.get("typescript")?.length, 2);
  assert.equal(fake.markers.get("json")?.length, 1);
  assert.equal(parker.stale, true);
});

test("WB46: unpark re-attaches the same model and restores its view", () => {
  const fake = fakeTarget();
  const parker = createParker(fake.target);
  parker.park();
  parker.unpark();
  assert.equal(fake.attached(), fake.model);
  assert.deepEqual(fake.calls.slice(-2), ["attach", "restore view"]);
  assert.equal(parker.parked, false);
});

test("WB49: a tab closed while parked never re-attaches its model to the disposed editor", () => {
  const fake = fakeTarget();
  const parker = createParker(fake.target);
  parker.park();
  // useMonacoEditor's cleanup runs before useFileProblems' on unmount: the editor is gone first.
  fake.disposeEditor();
  parker.unpark();
  assert.equal(fake.calls.at(-1), "editor disposed");
  assert.equal(parker.parked, false);
});

test("WB48: after unpark the kept markers stay stale until the services report again", () => {
  const fake = fakeTarget();
  const parker = createParker(fake.target);
  parker.park();
  parker.unpark();
  assert.equal(parker.stale, true);
  parker.markersChanged();
  assert.equal(parker.stale, false);
});

test("WB48: while parked a markers change does not make the kept markers fresh", () => {
  const parker = createParker(fakeTarget().target);
  parker.park();
  parker.markersChanged();
  assert.equal(parker.stale, true);
});

test("WB48: a parked file with no markers has nothing stale to show", () => {
  const fake = fakeTarget();
  fake.markers.set("typescript", []);
  const parker = createParker(fake.target);
  parker.park();
  assert.equal(parker.stale, false);
});

test("WB46: only a TS/JS model parks; JSON, CSS and HTML workers stop on their own", () => {
  const fake = fakeTarget("json");
  const parker = createParker(fake.target);
  assert.equal(parker.park(), false);
  assert.deepEqual(fake.calls, []);
});

test("WB46: park twice and unpark twice are no-ops past the first", () => {
  const fake = fakeTarget("javascript");
  const parker = createParker(fake.target);
  assert.equal(parker.park(), true);
  assert.equal(parker.park(), false);
  parker.unpark();
  const before = fake.calls.length;
  parker.unpark();
  assert.equal(fake.calls.length, before);
});

test("WB47: hidden 29 s then shown parks nothing; hidden 31 s parks once, shown unparks", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const parker = { park: mock.fn(() => true), unpark: mock.fn() };
  const timer = createParkTimer(parker);
  timer.shown(false);
  t.mock.timers.tick(PARK_AFTER_MS - 1_000);
  timer.shown(true);
  t.mock.timers.tick(10_000);
  assert.equal(parker.park.mock.callCount(), 0);
  timer.shown(false);
  t.mock.timers.tick(PARK_AFTER_MS + 1_000);
  assert.equal(parker.park.mock.callCount(), 1);
  timer.shown(true);
  assert.equal(parker.unpark.mock.callCount(), 1);
  timer.dispose();
});

test("WB47: hidden twice in a row keeps the first deadline; dispose cancels it", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const parker = { park: mock.fn(() => true), unpark: mock.fn() };
  const timer = createParkTimer(parker);
  timer.shown(false);
  t.mock.timers.tick(20_000);
  timer.shown(false);
  t.mock.timers.tick(11_000);
  assert.equal(parker.park.mock.callCount(), 1);
  const second = createParkTimer(parker);
  second.shown(false);
  second.dispose();
  t.mock.timers.tick(PARK_AFTER_MS * 2);
  assert.equal(parker.park.mock.callCount(), 1);
});

test("WB47: the park wait is the ruled 30 s", () => {
  assert.equal(PARK_AFTER_MS, 30_000);
});

test("WB47: a hidden post while parked keeps the frame parked, and the next show unparks it", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let parks = 0;
  const parker = { park: mock.fn(() => ++parks === 1), unpark: mock.fn() };
  const timer = createParkTimer(parker);
  timer.shown(false);
  t.mock.timers.tick(PARK_AFTER_MS);
  timer.shown(false);
  t.mock.timers.tick(PARK_AFTER_MS);
  timer.shown(true);
  assert.equal(parker.unpark.mock.callCount(), 1);
});

test("WB47: the frame starts shown and tells each listener only a change of the host's tab state", () => {
  const seen: boolean[] = [];
  assert.equal(frameShown.now(), true);
  const stop = frameShown.listen((shown) => seen.push(shown));
  frameShown.set(true);
  frameShown.set(false);
  frameShown.set(false);
  frameShown.set(true);
  stop();
  frameShown.set(false);
  assert.deepEqual(seen, [false, true]);
  assert.equal(frameShown.now(), false);
  frameShown.set(true);
});

test("WB49: a check cut short by a parked worker is caught, any other rejection still reports", () => {
  const rejection = (reason: unknown) => {
    let prevented = false;
    ignoreStoppedWorkerRejection({ reason, preventDefault: () => (prevented = true) });
    return prevented;
  };
  const canceled = Object.assign(new Error("Canceled"), { name: "Canceled" });
  assert.equal(rejection(canceled), true);
  assert.equal(rejection(new Error("Canceled")), false);
  assert.equal(rejection(new TypeError("boom")), false);
  assert.equal(rejection("Canceled"), false);
});
