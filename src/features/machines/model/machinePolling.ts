// Keeps the Explorer's machine list fresh while it is mounted: one load at a time wins (a newer
// refresh makes an older answer stale), each answer sets the next delay, window focus asks at once.
// Timers and focus come in as functions so the schedule is testable without a browser.
import { nextPollDelay, type LocalMachine } from "./localMachines";

export type MachineListAnswer = { kind: "ok"; machines: LocalMachine[] } | { kind: "disabled" } | { kind: "error" };
export interface MachineListUpdate {
  served: boolean;
  machines: LocalMachine[];
}

/** F18: a capability read that failed (null) cannot say, so the poll asks again; only false stops it. */
export function unservedKind(served: boolean | null): "disabled" | "error" | null {
  if (served === true) return null;
  return served === false ? "disabled" : "error";
}

export interface MachinePollingDeps {
  load: () => Promise<MachineListAnswer>;
  publish: (update: MachineListUpdate) => void;
  schedule: (run: () => void, ms: number) => () => void;
  onFocus: (run: () => void) => () => void;
}

export interface MachinePoller {
  refresh: () => Promise<void>;
  stop: () => void;
}

export function startMachinePolling(deps: MachinePollingDeps): MachinePoller {
  let generation = 0;
  let stopped = false;
  let last: LocalMachine[] = [];
  let cancelTimer = (): void => {};

  async function refresh(): Promise<void> {
    if (stopped) return;
    cancelTimer();
    const mine = ++generation;
    const answer = await deps.load();
    if (stopped || mine !== generation) return;
    if (answer.kind === "disabled") {
      deps.publish({ served: false, machines: [] });
      return;
    }
    if (answer.kind === "ok") {
      last = answer.machines;
      deps.publish({ served: true, machines: last });
    }
    cancelTimer = deps.schedule(() => void refresh(), nextPollDelay(last));
  }

  const stopFocus = deps.onFocus(() => void refresh());
  void refresh();
  return {
    refresh,
    stop: () => {
      stopped = true;
      cancelTimer();
      stopFocus();
    },
  };
}
