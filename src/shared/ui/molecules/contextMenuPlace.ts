// Where a right-click menu sits and how its keys move, kept apart from React so both are tested
// as plain functions. Used by every pointer menu: the desktop Explorer's and the tab strip's.

/** A key inside the open menu: the index to focus next, "close", or null for a key it does not use. */
export function menuKeyStep(key: string, index: number, count: number): number | "close" | null {
  switch (key) {
    case "ArrowDown": return (index + 1) % count;
    case "ArrowUp": return (index - 1 + count) % count;
    case "Home": return 0;
    case "End": return count - 1;
    case "Escape":
    case "Tab": return "close";
    default: return null;
  }
}

export const MENU_EDGE = 8;

/** A right-click's point, or the element's own lower-left corner when the menu key opened it with no pointer. */
export function menuPointOf(event: { clientX: number; clientY: number; currentTarget: Element }): { x: number; y: number } {
  if (event.clientX !== 0 || event.clientY !== 0) return { x: event.clientX, y: event.clientY };
  const box = event.currentTarget.getBoundingClientRect();
  return { x: box.left + 8, y: box.bottom };
}

/**
 * Where the menu sits for a press at `at`: at the pointer, kept MENU_EDGE inside the window, and no
 * taller than the window so a long menu in a short frame scrolls instead of being cut off. Sized by
 * its layout box, not getBoundingClientRect: the layout effect runs under the pop-in's first frame,
 * scale(0.98), and the scaled rect left the menu 3-4 px from the edge instead of 8 (packaged smoke).
 */
export function clampedMenuPlace(at: { x: number; y: number }, menu: { offsetWidth: number; offsetHeight: number }, view: { innerWidth: number; innerHeight: number }) {
  return {
    left: Math.max(MENU_EDGE, Math.min(at.x, view.innerWidth - menu.offsetWidth - MENU_EDGE)),
    top: Math.max(MENU_EDGE, Math.min(at.y, view.innerHeight - menu.offsetHeight - MENU_EDGE)),
    maxHeight: view.innerHeight - 2 * MENU_EDGE,
  };
}

type Target<E> = { dispatchEvent(event: E): boolean };
type Reopen<E> = {
  doc: { elementFromPoint(x: number, y: number): Target<E> | null };
  backdrop: { style: { pointerEvents: string } };
  at: { x: number; y: number };
  make(type: "contextmenu", init: { bubbles: true; cancelable: true; button: 2; clientX: number; clientY: number }): E;
};

/** A right-click on the open menu's backdrop: sends it to what the backdrop covers, so that row's menu
 *  replaces this one (VS Code). False when nothing is there. */
export function reopenUnder<E>({ doc, backdrop, at, make }: Reopen<E>): boolean {
  backdrop.style.pointerEvents = "none";
  const under = doc.elementFromPoint(at.x, at.y);
  if (!under) return false;
  under.dispatchEvent(make("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: at.x, clientY: at.y }));
  return true;
}
