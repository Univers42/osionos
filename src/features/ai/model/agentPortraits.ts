/**
 * A custom agent's portrait (H4): one of the robots of `bots.ts`, chosen in the
 * agent form and kept on this device, keyed by agent id. Only a robot key is
 * ever stored or read back — never a URL (the closed-set ruling of bots.ts) —
 * so a tampered localStorage entry is dropped on load.
 *
 * Caveat: per device — another browser shows the agent without its portrait
 * until it is picked there too. The service does not carry it.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

import { BOT_KEYS, type BotKey } from "@/shared/config/bots";
import { noticingJsonStorage } from "@/shared/lib/storage-full/noticingWrite";

const isBotKey = (value: unknown): value is BotKey => (BOT_KEYS as readonly unknown[]).includes(value);

function robotsOnly(value: unknown): Record<string, BotKey> {
  if (typeof value !== "object" || value === null) return {};
  return Object.fromEntries(Object.entries(value).filter(([, key]) => isBotKey(key))) as Record<string, BotKey>;
}

interface AgentPortraitsState {
  portraits: Record<string, BotKey>;
  /** null clears it; anything that is not a robot key is ignored. */
  setPortrait: (agentId: string, key: BotKey | null) => void;
}

export const useAgentPortraits = create<AgentPortraitsState>()(
  persist(
    (set, get) => ({
      portraits: {},
      setPortrait: (agentId, key) => {
        const rest = Object.fromEntries(Object.entries(get().portraits).filter(([id]) => id !== agentId));
        if (key === null) set({ portraits: rest });
        else if (isBotKey(key)) set({ portraits: { ...rest, [agentId]: key } });
      },
    }),
    {
      name: "osionos-agent-portraits",
      storage: noticingJsonStorage<{ portraits: Record<string, BotKey> }>("Agent portraits"),
      partialize: (state) => ({ portraits: state.portraits }),
      merge: (stored, current) => ({ ...current, portraits: robotsOnly((stored as { portraits?: unknown } | undefined)?.portraits) }),
    },
  ),
);
