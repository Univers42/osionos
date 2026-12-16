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
    /** A press the frame learned of another way: a lone release replayed as a menu (asap #241). */
    pressedAt(point: { clientX: number; clientY: number }) {
      last = { x: point.clientX, y: point.clientY, at: now() };
    },
  };
}

// Listening from load: the press that opens the first menu comes before any menu mounts.
export const framePointer = typeof window === "undefined" ? null : watchPointerMenus(window);

type MouseButton = { isTrusted: boolean; button: number; clientX: number; clientY: number };
type MouseTarget = { addEventListener(type: "mousedown" | "mouseup", listener: (event: MouseButton) => void, options?: { capture: boolean }): void };

/** asap #241 in a files frame: on X11 a right press that closes main's menu is not handed on, and the
 *  frame under it gets the right release alone, 1 ms after the close (Electron 44.8, Xvfb, 2026-12-16:
 *  `mouseup b2` with no mousedown). Main replays such a press on its own page, but its input-event
 *  never reports a cross-site frame's input, so the frame replays it: `open` gets the release's point.
 *  Caveat: a lone right release is taken as a closed menu's press. A right button pressed outside the
 *  window and released over this frame would open a menu too; a platform that hands the press on
 *  (macOS) sends no lone release and replays nothing. */
export function replayLoneRightRelease(target: MouseTarget, open: (at: MouseButton) => void) {
  let down = false;
  target.addEventListener("mousedown", (event) => {
    if (event.button === 2) down = true;
  }, { capture: true });
  target.addEventListener("mouseup", (event) => {
    if (event.button !== 2) return;
    const lone = event.isTrusted && !down;
    down = false;
    if (lone) open(event);
  }, { capture: true });
}

/** The frame's own right-click at a point: a contextmenu event on what is drawn there, which a menu
 *  the pointer just noted (framePointer) answers with main's menu. */
export function contextMenuAt(doc: Document, at: { clientX: number; clientY: number }) {
  framePointer?.pressedAt(at);
  doc.elementFromPoint(at.clientX, at.clientY)?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true, clientX: at.clientX, clientY: at.clientY, button: 2 }));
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
