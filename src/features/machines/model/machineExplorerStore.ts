// The Explorer's sources and what the person left open: the workspace, this computer, and one section
// per machine added over SSH. Layout only: what is on a machine stays in that machine's frame.
// Section ids are open ended, so a section the store has never seen reads its default here rather
// than from a key written ahead of time; the layout saved before machines existed is the same shape
// with two keys, which is why it loads unchanged.
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { noticingJsonStorage } from "@/shared/lib/storage-full/noticingWrite";
import type { TreesAct } from "./editorFrameProtocol";

export const CLOUD_SECTION = "cloud";
export const MACHINE_SECTION = "machine";

export function machineSectionId(machineId: string): string {
  return `ssh-${machineId}`;
}

/** Folded until the person opens it: this computer only. The workspace and a new machine show open. */
export function sectionCollapsed(collapsed: Record<string, boolean>, id: string): boolean {
  return collapsed[id] ?? id === MACHINE_SECTION;
}

export function sectionWeight(weight: Record<string, number>, id: string): number {
  return weight[id] ?? 1;
}

type Layout = { collapsed: Record<string, boolean>; weight: Record<string, number>; used: boolean };

function entriesOf<T>(value: unknown, keep: (entry: unknown) => entry is T): Record<string, T> {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, T] => keep(entry[1])));
}

const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";
const isWeight = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;

/** The saved layout over the defaults, keeping only well-formed entries. */
export function mergeExplorerLayout<S extends Layout>(persisted: unknown, current: S): S {
  const saved = persisted && typeof persisted === "object" ? persisted as Record<string, unknown> : {};
  return {
    ...current,
    collapsed: { ...current.collapsed, ...entriesOf(saved.collapsed, isBoolean) },
    weight: { ...current.weight, ...entriesOf(saved.weight, isWeight) },
    used: isBoolean(saved.used) ? saved.used : current.used,
  };
}

function without<T>(record: Record<string, T>, id: string): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => key !== id));
}

type MachineExplorerState = Layout & {
  /** This browser has opened the machine section before: it may reconnect on its own. */
  used: boolean;
  /** Bumps on every "Open Folder", per section: the section hands it to its frame. Not persisted. */
  openFolderRequests: Record<string, number>;
  /** The last Refresh or Collapse All asked of a section's frame, and how many so far. Not persisted. */
  treeRequests: Record<string, { act: TreesAct; n: number }>;
  toggle(id: string): void;
  resize(upperId: string, upperWeight: number, lowerId: string, lowerWeight: number): void;
  requestOpenFolder(id?: string): void;
  requestTrees(act: TreesAct, id?: string): void;
  markUsed(): void;
  /** Drops a forgotten machine's section from the saved layout. */
  forget(id: string): void;
};

export const useMachineExplorer = create<MachineExplorerState>()(persist((set) => ({
  collapsed: { [CLOUD_SECTION]: false, [MACHINE_SECTION]: true },
  weight: { [CLOUD_SECTION]: 1, [MACHINE_SECTION]: 1 },
  used: false,
  openFolderRequests: {},
  treeRequests: {},
  toggle: (id) => set((state) => ({ collapsed: { ...state.collapsed, [id]: !sectionCollapsed(state.collapsed, id) } })),
  resize: (upperId, upperWeight, lowerId, lowerWeight) => set((state) => ({ weight: { ...state.weight, [upperId]: upperWeight, [lowerId]: lowerWeight } })),
  requestOpenFolder: (id = MACHINE_SECTION) => set((state) => ({
    collapsed: { ...state.collapsed, [id]: false },
    openFolderRequests: { ...state.openFolderRequests, [id]: (state.openFolderRequests[id] ?? 0) + 1 },
  })),
  requestTrees: (act, id = MACHINE_SECTION) => set((state) => ({
    treeRequests: { ...state.treeRequests, [id]: { act, n: (state.treeRequests[id]?.n ?? 0) + 1 } },
  })),
  markUsed: () => set({ used: true }),
  forget: (id) => set((state) => ({
    collapsed: without(state.collapsed, id),
    weight: without(state.weight, id),
    openFolderRequests: without(state.openFolderRequests, id),
    treeRequests: without(state.treeRequests, id),
  })),
}), {
  name: "osionos:machine-explorer",
  storage: noticingJsonStorage("Explorer layout"),
  partialize: ({ collapsed, weight, used }) => ({ collapsed, weight, used }),
  merge: mergeExplorerLayout,
}));
