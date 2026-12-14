// The browser half of the machine list: the poller runs while the Explorer that shows machines is
// mounted, on real timers and window focus, and the section actions go through the same poller so
// a change shows without waiting for the next tick.
import React from "react";

import { createIdleConnects } from "./idleConnects";
import { connectLocalMachine, forgetLocalMachine, listLocalMachines } from "./localMachinesApi";
import type { LocalMachine } from "./localMachines";
import { useLocalMachinesStore } from "./localMachinesStore";
import { machineSectionId, sectionCollapsed, useMachineExplorer } from "./machineExplorerStore";
import { startMachinePolling, type MachinePoller } from "./machinePolling";

let poller: MachinePoller | null = null;

const schedule = (run: () => void, ms: number): (() => void) => {
  const timer = window.setTimeout(run, ms);
  return () => window.clearTimeout(timer);
};

const onFocus = (run: () => void): (() => void) => {
  window.addEventListener("focus", run);
  return () => window.removeEventListener("focus", run);
};

export function useLocalMachinePolling(enabled: boolean): void {
  React.useEffect(() => {
    if (!enabled) return undefined;
    const own = startMachinePolling({
      load: listLocalMachines,
      publish: (update) => useLocalMachinesStore.getState().publish(update),
      schedule,
      onFocus,
    });
    poller = own;
    return () => {
      own.stop();
      if (poller === own) poller = null;
    };
  }, [enabled]);
}

export const refreshLocalMachines = (): Promise<void> => poller?.refresh() ?? Promise.resolve();

export async function reconnectMachine(machine: LocalMachine): Promise<void> {
  useLocalMachinesStore.getState().patch(machine.id, { state: "connecting", route: machine.route });
  const outcome = await connectLocalMachine(machine);
  if (outcome.kind === "ok") useLocalMachinesStore.getState().patch(machine.id, outcome.value);
  else await refreshLocalMachines();
}

// One guard for the app: two Explorers observing the same machine must still ask once.
const idleConnects = createIdleConnects(reconnectMachine);

export function useIdleConnects(machines: readonly LocalMachine[], collapsed: Record<string, boolean>): void {
  React.useEffect(() => {
    idleConnects.observe(machines, (id) => !sectionCollapsed(collapsed, machineSectionId(id)));
  }, [machines, collapsed]);
}

/** Throws the fixed line on a refusal, which is what ConfirmModal shows in place. */
export async function forgetMachine(id: string): Promise<void> {
  const outcome = await forgetLocalMachine(id);
  if (outcome.kind === "error") throw new Error(outcome.message);
  useLocalMachinesStore.getState().remove(id);
  useMachineExplorer.getState().forget(machineSectionId(id));
}
