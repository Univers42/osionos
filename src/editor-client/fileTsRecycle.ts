// Recycles a shown TS/JS frame's language worker once it goes quiet (workbench amendment 4, WB74).
// The first check leaves about 65 MiB of young garbage in the worker that V8 does not collect while
// the worker idles (amendment 4: ΔTS1 117.7 MiB, Linux packaged, files smoke 2026-12-15). So
// after the first check plus 2 s with no request in flight the worker is disposed, by the same
// options re-set the park uses, with the models unattached so the restarted adapter does not check
// them again; their markers go back as they were. The next edit, hover or completion starts a new
// worker. Kept free of Monaco imports so the recipe is tested on mocks.

export const RECYCLE_AFTER_MS = 2_000;

const TS_OWNERS = ["typescript", "javascript"] as const;

export type WorkerPort = {
  postMessage(message: unknown, ...rest: unknown[]): void;
  addEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
};

export type Schedule = { set(run: () => void, ms: number): unknown; clear(handle: unknown): void };

const SYSTEM_SCHEDULE: Schedule = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export type QuietWatch = { edited(): void; dispose(): void };

const fieldOf = (data: unknown, key: string): unknown =>
  typeof data === "object" && data !== null ? (data as Record<string, unknown>)[key] : undefined;

// Caveat: "quiet" is read off Monaco 0.56's worker protocol (base/common/worker/webWorker.js: a
// page request is {type: 0, req}, its answer {type: 1, seq}). A Monaco that changes that shape is
// never seen answering, so its worker is never recycled: memory as before, no result lost. A
// request the worker never answers holds the worker forever, the same way.
export function watchWorkerQuiet(worker: WorkerPort, onQuiet: () => void, schedule: Schedule = SYSTEM_SCHEDULE): QuietWatch {
  const pending = new Set<unknown>();
  let timer: unknown = null;
  let checked = false;
  let done = false;
  const cancel = () => {
    if (timer !== null) schedule.clear(timer);
    timer = null;
  };
  const arm = () => {
    cancel();
    if (done || !checked || pending.size > 0) return;
    timer = schedule.set(() => {
      timer = null;
      done = true;
      onQuiet();
    }, RECYCLE_AFTER_MS);
  };
  const post = worker.postMessage.bind(worker);
  worker.postMessage = (message, ...rest) => {
    if (fieldOf(message, "type") === 0) {
      pending.add(fieldOf(message, "req"));
      cancel();
    }
    post(message, ...rest);
  };
  worker.addEventListener("message", (event) => {
    if (fieldOf(event.data, "type") !== 1 || !pending.delete(fieldOf(event.data, "seq"))) return;
    checked = true;
    arm();
  });
  return {
    // An edit's check runs 500 ms later (languageFeatures.js debounce); restarting the wait keeps
    // the recycle from cancelling it, which would leave the file's markers out of date.
    edited: arm,
    dispose: () => {
      done = true;
      cancel();
    },
  };
}

export type RecycleTarget<M> = {
  models(): readonly M[];
  markers: {
    read(model: M, owner: string): readonly unknown[];
    write(model: M, owner: string, markers: readonly unknown[]): void;
  };
  defaults: readonly {
    getDiagnosticsOptions(): object;
    setDiagnosticsOptions(options: object): void;
  }[];
  /** Runs `run` while every one of `models` reads as attached to no editor. */
  unattached(models: readonly M[], run: () => void): void;
};

export function recycleKeepingMarkers<M>(target: RecycleTarget<M>): void {
  const models = target.models();
  const kept = models.flatMap((model) => TS_OWNERS.map((owner) => [model, owner, target.markers.read(model, owner)] as const));
  target.unattached(models, () => {
    for (const defaults of target.defaults) defaults.setDiagnosticsOptions({ ...defaults.getDiagnosticsOptions() });
  });
  for (const [model, owner, markers] of kept) if (markers.length > 0) target.markers.write(model, owner, markers);
}
