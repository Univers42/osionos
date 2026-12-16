// Parks a hidden TS/JS file frame's language worker (workbench amendment 1, WB46–WB48).
// Monaco's TS worker never idles out, so 10 hidden TS tabs cost ~400 MiB of workers. Re-setting
// the diagnostics options is the one public call that disposes it (Monaco 0.56
// workerManager.js onDidChange → _stopWorker); the model is detached first so that, under
// onlyVisible, the restarted adapter does not validate it again and wake a new worker. The frame's
// editor worker (links, word completion) stops with it: Monaco keeps it 5 min after its last use, and
// the files smoke's 10-tab step drops renderer PSS 7.6 MiB with it (median of 5 paired runs, 3 parked
// frames, Linux xvfb packaged, 2026-12-15); the next request after unpark starts a new one.
// Kept free of Monaco imports so the recipe is tested on mocks.

export const PARK_AFTER_MS = 30_000;

const PARKED_LANGUAGES = new Set(["typescript", "javascript"]);
const TS_OWNERS = ["typescript", "javascript"] as const;

type Model = { getLanguageId(): string };

export type ParkTarget<M extends Model, V> = {
  editor: {
    getModel(): M | null;
    setModel(model: M | null): void;
    saveViewState(): V | null;
    restoreViewState(state: V | null): void;
    onDidDispose(listener: () => void): unknown;
  };
  markers: {
    read(model: M, owner: string): readonly unknown[];
    write(model: M, owner: string, markers: readonly unknown[]): void;
  };
  defaults: readonly {
    getDiagnosticsOptions(): object;
    setDiagnosticsOptions(options: object): void;
  }[];
  stopEditorWorker(): void;
  watchEditorStarts?(started: () => void): () => void;
  cancelRecycle?(): void;
};

export type Parker = {
  park(): boolean;
  unpark(): void;
  markersChanged(): void;
  readonly parked: boolean;
  readonly stale: boolean;
};

function detachForPark<M extends Model, V>(target: ParkTarget<M, V>, model: M) {
  const kept = TS_OWNERS.map((owner) => [owner, target.markers.read(model, owner)] as const);
  const view = target.editor.saveViewState();
  target.cancelRecycle?.();
  target.editor.setModel(null);
  for (const defaults of target.defaults) {
    defaults.setDiagnosticsOptions({ ...defaults.getDiagnosticsOptions(), onlyVisible: true });
  }
  // The adapter clears its owner's markers on detach and on restart; the last checked set
  // goes back so the report keeps it (marked stale) instead of an empty list.
  for (const [owner, markers] of kept) if (markers.length > 0) target.markers.write(model, owner, markers);
  target.stopEditorWorker();
  return { model, view, hasMarkers: kept.some(([, markers]) => markers.length > 0) };
}

function watchParkedWorker<M extends Model, V>(target: ParkTarget<M, V>) {
  let active = true;
  const unsubscribe = target.watchEditorStarts?.(() => {
    // Caveat: Monaco reports construction before its manager finishes acquiring the client.
    // Wait for that stack to unwind. A manager that registers it in a later task could escape.
    queueMicrotask(() => {
      if (active) target.stopEditorWorker();
    });
  });
  return () => {
    active = false;
    unsubscribe?.();
  };
}

export function createParker<M extends Model, V>(target: ParkTarget<M, V>): Parker {
  let parked: { model: M; view: V | null; hasMarkers: boolean } | null = null;
  let stale = false;
  let stopWatching: (() => void) | undefined;
  function leavePark() {
    stopWatching?.();
    stopWatching = undefined;
    parked = null;
  }

  // A tab closed while parked: the editor is disposed before the problems hook's cleanup unparks,
  // and setModel on a disposed editor would rebuild a view nobody frees.
  target.editor.onDidDispose(leavePark);

  function park(): boolean {
    const model = target.editor.getModel();
    if (parked || !model || !PARKED_LANGUAGES.has(model.getLanguageId())) return false;
    parked = detachForPark(target, model);
    stopWatching = watchParkedWorker(target);
    stale = parked.hasMarkers;
    return true;
  }

  function unpark(): void {
    if (!parked) return;
    const { model, view } = parked;
    leavePark();
    target.editor.setModel(model);
    target.editor.restoreViewState(view);
  }

  return {
    park,
    unpark,
    markersChanged: () => {
      if (!parked) stale = false;
    },
    get parked() {
      return parked !== null;
    },
    get stale() {
      return stale;
    },
  };
}

export type ParkTimer = { shown(isShown: boolean): void; dispose(): void };

// Caveat: "hidden" is whatever the host last posted; a host that never posts leaves the frame
// shown forever, so its worker is never parked (over-spends memory, never loses markers).
export function createParkTimer(parker: Pick<Parker, "park" | "unpark">): ParkTimer {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let parked = false;
  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  return {
    shown(isShown) {
      if (isShown) {
        cancel();
        if (parked) parker.unpark();
        parked = false;
        return;
      }
      if (timer !== null || parked) return;
      timer = setTimeout(() => {
        timer = null;
        parked = parker.park();
      }, PARK_AFTER_MS);
    },
    dispose: cancel,
  };
}

// One frame shows one file, so its tab state is one value: what the host last posted (EDITOR_SHOWN).
let shownNow = true;
const shownListeners = new Set<(shown: boolean) => void>();

export const frameShown = {
  now: (): boolean => shownNow,
  set(shown: boolean): void {
    if (shown === shownNow) return;
    shownNow = shown;
    for (const listener of shownListeners) listener(shown);
  },
  listen(listener: (shown: boolean) => void): () => void {
    shownListeners.add(listener);
    return () => shownListeners.delete(listener);
  },
};

// Parking re-sets the diagnostics options, which disposes the TS worker client; a check that asks
// the disposed client to sync rejects with Monaco's canceled() error (editorWorkerService.js
// workerWithSyncedResources), and the TS adapter's _doValidate never catches it. Only that exact
// shape is swallowed; Monaco's own onUnexpectedError ignores the same error.
export function ignoreStoppedWorkerRejection(event: { reason: unknown; preventDefault(): void }): void {
  const { reason } = event;
  if (reason instanceof Error && reason.name === "Canceled" && reason.message === "Canceled") event.preventDefault();
}

type IdleStop = { _lastWorkerUsedTime?: unknown; _checkStopIdleWorker?: unknown };

// Runs Monaco's own idle stop of the editor worker now instead of up to 7.5 min later (0.56
// editorWorkerService.js WorkerManager: _checkStopIdleWorker disposes the client and withWorker
// makes a new one on the next request). `service` is the frame's IEditorWorkerService.
// Caveat: both fields are Monaco internals; on a Monaco without them this returns false and the
// worker stays until Monaco stops it itself (memory only, no feature lost). The files smoke's
// parked-frames-hold-no-editor-worker line is what notices an upgrade that drops them.
export function stopIdleEditorWorker(service: unknown): boolean {
  const manager = (service as { _workerManager?: IdleStop } | null)?._workerManager;
  if (!manager || typeof manager._lastWorkerUsedTime !== "number" || typeof manager._checkStopIdleWorker !== "function") return false;
  manager._lastWorkerUsedTime = 0;
  (manager._checkStopIdleWorker as () => void).call(manager);
  return true;
}
