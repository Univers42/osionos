/**
 * The bot cursor (bots BT12-BT14): where the robot of the user's own run is writing.
 *
 * Fed only by `write.applied` frames of the run THIS client started (assistantTurn's
 * noteApplied): a peer's view never receives that stream, and nothing here is sent anywhere.
 * It is its own store on purpose, apart from the collab member cursor map: a bot is not a
 * member, carries no seq and must never enter the roster (BT15-BT17 keep peer bot cursors
 * blocked until the relay mints them).
 */

import { create } from "zustand";

import { BOTS, botForAgent, type BotKey } from "@/shared/config/bots";

import { speakerFromEvent } from "./runSpeaker";

export interface BotCursor {
  pageId: string;
  blockId: string;
  /** The robot drawn: a custom agent has none of its own, so it wears the assistant's, under its own name. */
  bot: BotKey;
  name: string;
  /** Bumped on every move, so the same block written twice flashes twice. */
  move: number;
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** The cursor a `write.applied` frame places; null when it names no block (an older service, a non-block write). */
export function botCursorFromEvent(data: Record<string, unknown>, move = 0): BotCursor | null {
  const blockId = str(data.blockId);
  const pageId = str(data.target);
  if (!blockId || !pageId) return null;
  const speaker = speakerFromEvent(data);
  const key = speaker?.kind === "custom" ? null : botForAgent(speaker?.id);
  const bot = BOTS.find((candidate) => candidate.key === key);
  return { pageId, blockId, bot: bot?.key ?? "assistant", name: bot?.name ?? speaker?.name ?? "Assistant", move };
}

interface BotCursorState {
  cursor: BotCursor | null;
  show(data: Record<string, unknown>): void;
  clear(): void;
}

export const useBotCursor = create<BotCursorState>((set, get) => ({
  cursor: null,
  show(data) {
    const next = botCursorFromEvent(data, (get().cursor?.move ?? 0) + 1);
    if (next) set({ cursor: next });
  },
  clear() {
    set({ cursor: null });
  },
}));
