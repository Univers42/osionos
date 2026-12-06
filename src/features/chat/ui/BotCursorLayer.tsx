/**
 * The bot cursor drawn in the run starter's own view (bots BT12-BT14): a tinted caret with
 * the robot's portrait chip and name, beside the block its last write made, and that block
 * flashed in the robot's tint. A portal to <body>, pointer-events none, so it never
 * re-renders or blocks the editor; it draws only when that block is in this document.
 *
 * The flash is set in the first animation frame the block exists in (the same frame when
 * it already does), so the eye sees write and flash together.
 * Caveat: the block of a fresh write appears only once the page re-reads its content; a
 * block still absent after FIND_FRAMES frames (a slow read, the page not open) gets no
 * cursor. The cursor hides HIDE_MS after the last write: a run that pauses longer loses it
 * until its next write.
 */

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { BotPortrait } from "@/shared/ui/bots/BotPortrait";

import { useBotCursor, type BotCursor } from "../model/botCursor";

const FIND_FRAMES = 180;
const HIDE_MS = 5_000;
const FLASH_ATTR = "data-bot-flash";

function blockOf(blockId: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(blockId)}"]`);
}

/**
 * Marks `block` while the cursor sits on it: the CSS flashes it once and keeps a tinted
 * outline, which is all reduced motion shows. Re-adding restarts the flash on a second write.
 */
function flash(block: HTMLElement, cursor: BotCursor): void {
  block.removeAttribute(FLASH_ATTR);
  void block.offsetWidth;
  block.setAttribute(FLASH_ATTR, cursor.bot);
}

interface Spot {
  top: number;
  left: number;
}

/** Follows the cursor's block every frame while it shows; null while the block is not found. */
function useBotSpot(cursor: BotCursor | null): Spot | null {
  const [spot, setSpot] = useState<Spot | null>(null);
  useEffect(() => {
    setSpot(null);
    if (!cursor) return undefined;
    let frame = 0;
    let flashed: HTMLElement | null = null;
    let raf = 0;
    const step = () => {
      const block = blockOf(cursor.blockId);
      if (block && block !== flashed) {
        flashed?.removeAttribute(FLASH_ATTR);
        flash(block, cursor);
        flashed = block;
      }
      if (block) {
        const rect = block.getBoundingClientRect();
        setSpot((prev) => (prev && prev.top === rect.top && prev.left === rect.left ? prev : { top: rect.top, left: rect.left }));
      } else if (++frame > FIND_FRAMES && !flashed) {
        return;
      }
      raf = requestAnimationFrame(step);
    };
    step();
    const hide = setTimeout(() => useBotCursor.getState().clear(), HIDE_MS);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(hide);
      flashed?.removeAttribute(FLASH_ATTR);
    };
  }, [cursor]);
  return spot;
}

export const BotCursorLayer: React.FC = () => {
  const cursor = useBotCursor((state) => state.cursor);
  const spot = useBotSpot(cursor);
  if (!cursor || !spot || typeof document === "undefined") return null;
  return createPortal(
    <div
      className="osio-bot-cursor"
      data-testid="bot-cursor"
      data-bot={cursor.bot}
      data-block={cursor.blockId}
      role="status"
      style={{ top: spot.top, left: spot.left }}
    >
      <span className="osio-bot-cursor__caret" aria-hidden />
      <span className="osio-bot-cursor__chip">
        <BotPortrait bot={cursor.bot} size={18} />
        <span>{cursor.name}</span>
        <span className="sr-only"> is writing here</span>
      </span>
    </div>,
    document.body,
  );
};
