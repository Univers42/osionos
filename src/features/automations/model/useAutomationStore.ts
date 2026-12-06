import { create } from "zustand";
import { persist } from "zustand/middleware";
import { noticingJsonStorage } from "@/shared/lib/storage-full/noticingWrite";
import { setItemEvictingPageCaches } from "@/store/pageStore.helpers";

import { useToastStore } from "@osionos/ui/primitives/useToastStore";

import { comboSteps } from "./combo";
import { commandById } from "./commandRegistry";
import { DEFAULT_AUTOMATIONS } from "./defaultAutomations";
import { mergeAutomations } from "./mergeAutomations";
import type { Automation, CommandId } from "./types";
import { cleanAutomations, MAX_WORKFLOW_STEPS } from "./workflow";

/**
 * The durable shortcut store: DEFAULT_AUTOMATIONS layered with user `overrides`
 * (a full replacement per id) plus user-added `custom` automations. Persists to
 * localStorage (the house settings pattern) so rebindings survive a reload and
 * export/import is plain JSON — the user's shareable "config file".
 */
interface AutomationPatch extends Partial<Omit<Automation, "trigger">> {
  trigger?: Partial<Automation["trigger"]>;
}

interface AutomationStoreState {
  overrides: Record<string, Automation>;
  custom: Automation[];
  automations: () => Automation[];
  updateAutomation: (id: string, patch: AutomationPatch) => void;
  toggleEnabled: (id: string) => void;
  resetBinding: (id: string) => void;
  resetAll: () => void;
  addAutomation: () => void;
  /** A user workflow (H5): ordered registry commands, unbound until the user gives it a key. */
  addWorkflow: (name: string, commandIds: readonly string[]) => boolean;
  /** Adds the account copy's custom automations this device lacks, by id; local ones win (HC41). */
  mergeCustom: (raw: unknown) => void;
  removeAutomation: (id: string) => void;
  exportJson: () => string;
  importJson: (json: string) => boolean;
  conflicts: () => Set<string>;
}

function baseById(id: string): Automation | undefined {
  return DEFAULT_AUTOMATIONS.find((automation) => automation.id === id);
}

function conflictKey(automation: Automation): string {
  // Chord-aware: normalizeComboString only splits on "+", so it would mangle
  // "mod+k mod+z" down to "mod+z" and falsely report a clash with Undo.
  return `${comboSteps(automation.trigger.combo).join(" ")}::${automation.trigger.when}`;
}

/** Ids of enabled automations that share a combo + condition with another enabled one. */
export function computeConflicts(list: Automation[]): Set<string> {
  const counts = new Map<string, number>();
  for (const automation of list) {
    if (!automation.enabled || !automation.trigger.combo) continue;
    counts.set(conflictKey(automation), (counts.get(conflictKey(automation)) ?? 0) + 1);
  }
  const conflicted = new Set<string>();
  for (const automation of list) {
    if (automation.enabled && automation.trigger.combo && (counts.get(conflictKey(automation)) ?? 0) > 1) {
      conflicted.add(automation.id);
    }
  }
  return conflicted;
}

const isKnownCommand = (id: string): boolean => Object.hasOwn(commandById, id);

/** Unknown or malformed steps never run: they are dropped and named once (ruling HC38). */
function checked(raw: unknown): Automation[] {
  const { automations, dropped } = cleanAutomations(Array.isArray(raw) ? raw : [], isKnownCommand);
  if (dropped.length > 0) {
    useToastStore.getState().push({ kind: "warning", title: "Some shortcut steps were skipped", description: `Unknown or invalid steps: ${dropped.join(", ")}` });
  }
  return automations;
}

function checkedOverrides(raw: unknown): Record<string, Automation> {
  const list = raw && typeof raw === "object" ? Object.values(raw as Record<string, unknown>) : [];
  return Object.fromEntries(checked(list).map((automation) => [automation.id, automation]));
}

export const useAutomationStore = create<AutomationStoreState>()(
  persist(
    (set, get) => ({
      overrides: {},
      custom: [],
      automations: () => {
        const { overrides, custom } = get();
        return mergeAutomations(DEFAULT_AUTOMATIONS, overrides, custom);
      },
      updateAutomation: (id, patch) =>
        set((state) => {
          const current = state.overrides[id] ?? baseById(id) ?? state.custom.find((automation) => automation.id === id);
          if (!current) return state;
          const next: Automation = { ...current, ...patch, trigger: { ...current.trigger, ...(patch.trigger ?? {}) } };
          if (state.custom.some((automation) => automation.id === id)) {
            return { custom: state.custom.map((automation) => (automation.id === id ? next : automation)) };
          }
          return { overrides: { ...state.overrides, [id]: next } };
        }),
      toggleEnabled: (id) => {
        const current = get().overrides[id] ?? baseById(id) ?? get().custom.find((automation) => automation.id === id);
        if (current) get().updateAutomation(id, { enabled: !current.enabled });
      },
      resetBinding: (id) =>
        set((state) => {
          if (state.custom.some((automation) => automation.id === id)) {
            return { custom: state.custom.filter((automation) => automation.id !== id) };
          }
          const nextOverrides = { ...state.overrides };
          delete nextOverrides[id];
          return { overrides: nextOverrides };
        }),
      resetAll: () => set({ overrides: {}, custom: [] }),
      addAutomation: () =>
        set((state) => ({
          custom: [
            ...state.custom,
            {
              id: crypto.randomUUID(),
              name: "New shortcut",
              enabled: true,
              trigger: { type: "keyboard", combo: "", when: "always" },
              actions: [{ type: "run_command", commandId: "openSearch" }],
            },
          ],
        })),
      addWorkflow: (name, commandIds) => {
        const automation = checked([{
          id: crypto.randomUUID(),
          name: name.trim().slice(0, 80) || "New workflow",
          enabled: true,
          trigger: { type: "keyboard", combo: "", when: "always" },
          actions: commandIds.slice(0, MAX_WORKFLOW_STEPS).map((commandId) => ({ type: "run_command", commandId: commandId as CommandId })),
        }])[0];
        if (!automation) return false;
        set((state) => ({ custom: [...state.custom, automation] }));
        return true;
      },
      mergeCustom: (raw) =>
        set((state) => {
          const known = new Set(state.custom.map((automation) => automation.id));
          const added = checked(raw).filter((automation) => !known.has(automation.id));
          return added.length > 0 ? { custom: [...state.custom, ...added] } : state;
        }),
      removeAutomation: (id) =>
        set((state) => ({
          custom: state.custom.filter((automation) => automation.id !== id),
          overrides: Object.fromEntries(Object.entries(state.overrides).filter(([key]) => key !== id)),
        })),
      exportJson: () => JSON.stringify({ overrides: get().overrides, custom: get().custom }, null, 2),
      importJson: (json) => {
        try {
          const parsed = JSON.parse(json) as { overrides?: unknown; custom?: unknown };
          set({ overrides: checkedOverrides(parsed.overrides), custom: checked(parsed.custom) });
          return true;
        } catch {
          return false;
        }
      },
      conflicts: () => computeConflicts(get().automations()),
    }),
    // Caveat: a refused write evicts every workspace page cache (refetched on open) and may still
    // be refused; the state then lives in memory this session and the refusal is shown once.
    {
      name: "osionos:settings:automations",
      storage: noticingJsonStorage("Shortcuts", setItemEvictingPageCaches),
      partialize: (state) => ({ overrides: state.overrides, custom: state.custom }),
      merge: (persisted, current) => {
        const stored = (persisted ?? {}) as { overrides?: unknown; custom?: unknown };
        return { ...current, overrides: checkedOverrides(stored.overrides), custom: checked(stored.custom) };
      },
    },
  ),
);
