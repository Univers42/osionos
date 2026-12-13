// The machines the Explorer shows as sections (files edition, h6Machines). In memory only: the
// desktop owns the list, so a reload asks it again rather than trusting a copy.
import { create } from "zustand";

import type { LocalMachine } from "./localMachines";
import type { MachineListUpdate } from "./machinePolling";

interface LocalMachinesState extends MachineListUpdate {
  publish: (update: MachineListUpdate) => void;
  patch: (id: string, part: Pick<LocalMachine, "state" | "route">) => void;
  remove: (id: string) => void;
}

export const useLocalMachinesStore = create<LocalMachinesState>((set) => ({
  served: false,
  machines: [],
  publish: (update) => set(update),
  patch: (id, part) => set((state) => ({ machines: state.machines.map((machine) => (machine.id === id ? { ...machine, ...part } : machine)) })),
  remove: (id) => set((state) => ({ machines: state.machines.filter((machine) => machine.id !== id) })),
}));
