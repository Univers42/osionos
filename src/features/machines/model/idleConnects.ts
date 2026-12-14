// Listing machines never dials (MS49): a machine reads `idle` until something asks for its link, and
// the something is its section being open. One ask per stretch of idle, wherever the observe comes
// from (every poll tick and every render observes): the guard re-arms only once the machine has read
// as another state with no ask of its own running, so the Connecting shown during the ask and a
// failed ask that lands back on idle never loop into a second dial.
import type { LocalMachine } from "./localMachines";

export interface IdleConnects {
  observe(machines: readonly LocalMachine[], isExpanded: (id: string) => boolean): void;
}

export function createIdleConnects(connect: (machine: LocalMachine) => Promise<void>): IdleConnects {
  const asked = new Set<string>();
  const inflight = new Set<string>();
  const ask = (machine: LocalMachine): void => {
    asked.add(machine.id);
    inflight.add(machine.id);
    void connect(machine).catch(() => undefined).finally(() => inflight.delete(machine.id));
  };
  return {
    observe(machines, isExpanded) {
      const listed = new Set(machines.map((machine) => machine.id));
      for (const id of asked) if (!listed.has(id) && !inflight.has(id)) asked.delete(id);
      for (const machine of machines) {
        if (machine.state !== "idle") {
          if (!inflight.has(machine.id)) asked.delete(machine.id);
        } else if (isExpanded(machine.id) && !asked.has(machine.id)) ask(machine);
      }
    },
  };
}
