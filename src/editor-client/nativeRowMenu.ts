// The desktop tree's row menu drawn by main (ctxmenu fix 2026-12-15): a menu drawn in this frame is cut
// at the frame's edge, main's opens at the pointer over the whole window. The wire names ids and a held
// key only; main labels them from its own table, so this frame never puts words in main's menu.
import { HELD, type DesktopMenuItem, type DesktopMenuItemId } from "./desktopMenu";

export type MenuWire<Id extends string = DesktopMenuItemId> = { items: { id: Id; disabled: boolean }[]; held: keyof typeof HELD | null };

const HELD_KEYS = Object.keys(HELD) as (keyof typeof HELD)[];

export function menuWire(items: readonly DesktopMenuItem[], held: string | null): MenuWire {
  return { items: items.map(({ id, disabled }) => ({ id, disabled })), held: HELD_KEYS.find((key) => HELD[key] === held) ?? null };
}

type PointerDown = { isTrusted: boolean; button: number; ctrlKey: boolean; clientX: number; clientY: number };
type PointerTarget = { addEventListener(type: "pointerdown", listener: (event: PointerDown) => void, options?: { capture: boolean }): void };

const RECENT_MS = 1500;
const NEAR_PX = 4;

/** Main's menu opens at the cursor, so only a menu a right press opened may go native; a keyboard one
 *  (Shift+F10, the menu key) keeps the frame's menu at its row.
 *  Caveat: matched by time and place, not by event identity. A keyboard menu opened within 1.5 s of a
 *  right press on the same spot goes native at the cursor (the same spot, so the same place); a right
 *  press whose contextmenu lands more than 4 px away (a touchpad drag) gets the frame's menu, which is
 *  cut at the frame's edge as before. */
export function watchPointerMenus(target: PointerTarget, now: () => number = Date.now) {
  let last: { x: number; y: number; at: number } | null = null;
  target.addEventListener("pointerdown", (event) => {
    if (!event.isTrusted || !(event.button === 2 || (event.button === 0 && event.ctrlKey))) return;
    last = { x: event.clientX, y: event.clientY, at: now() };
  }, { capture: true });
  return {
    openedByPointer(at: { x: number; y: number }): boolean {
      return last !== null && now() - last.at <= RECENT_MS && Math.abs(at.x - last.x) <= NEAR_PX && Math.abs(at.y - last.y) <= NEAR_PX;
    },
  };
}

export type NativeMenu<Id extends string = DesktopMenuItemId> = (wire: MenuWire<Id>) => Promise<unknown>;

/** True once main drew the menu (the chosen item, if any, has run); false when the frame must draw its
 *  own: an older main without the op, an unfocused window, or an answer of another shape. Only an id
 *  the wire offered enabled runs, so a confused answer cannot run a held item. */
export async function popNative<Id extends string>(native: NativeMenu<Id>, wire: MenuWire<Id>, run: (id: Id) => void): Promise<boolean> {
  let answer: unknown;
  try {
    answer = await native(wire);
  } catch {
    return false;
  }
  if (typeof answer !== "object" || answer === null || !("chosen" in answer)) return false;
  const chosen = wire.items.find((item) => item.id === answer.chosen && !item.disabled);
  if (chosen) run(chosen.id);
  return true;
}
