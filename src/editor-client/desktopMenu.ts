// What the desktop tree's right-click menu offers (ruling disk-file-tabs LF60). Nothing here needs a
// path to leave the frame, so there is no Copy path, Reveal, Duplicate, Cut, Copy or Paste (F1).

/** Why rename and delete are held. Fixed strings: never built from what main answered. */
export const HELD = {
  unarmed: "Click in the Explorer first: Rename and Delete wait for a click inside it.",
  readOnly: "Edits are off for this folder. Choose Allow edits… to turn them on.",
} as const;

export type DesktopMenuItemId = "newFile" | "newFolder" | "rename" | "delete" | "allowEdits";
export type DesktopMenuItem = { id: DesktopMenuItemId; label: string; disabled: boolean; reason?: string };

/** The arm gate is checked first: a frame nobody clicked says so before it says the folder is read-only. */
export function heldReason(state: { armed: boolean; edits: boolean }): string | null {
  if (!state.armed) return HELD.unarmed;
  return state.edits ? null : HELD.readOnly;
}

/** A row gets create, rename and delete; the empty area and a folder header get create only. Create
 *  is never held (LF60). `edits` off adds the way to turn them on, which main asks its owner about. */
export function desktopMenuItems(at: { row: boolean; held: string | null; edits: boolean }): DesktopMenuItem[] {
  const items: DesktopMenuItem[] = [
    { id: "newFile", label: "New file", disabled: false },
    { id: "newFolder", label: "New folder", disabled: false },
  ];
  if (at.row) {
    const gated = at.held === null ? { disabled: false } : { disabled: true, reason: at.held };
    items.push({ id: "rename", label: "Rename", ...gated }, { id: "delete", label: "Delete", ...gated });
  }
  if (!at.edits) items.push({ id: "allowEdits", label: "Allow edits…", disabled: false });
  return items;
}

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

/**
 * Where the menu sits for a press at `at`: at the pointer, kept MENU_EDGE inside the window. Sized by
 * its layout box, not getBoundingClientRect: the layout effect runs under the pop-in's first frame,
 * scale(0.98), and the scaled rect left the menu 3-4 px from the edge instead of 8 (packaged smoke).
 */
export function clampedMenuPlace(at: { x: number; y: number }, menu: { offsetWidth: number; offsetHeight: number }, view: { innerWidth: number; innerHeight: number }) {
  return {
    left: Math.max(MENU_EDGE, Math.min(at.x, view.innerWidth - menu.offsetWidth - MENU_EDGE)),
    top: Math.max(MENU_EDGE, Math.min(at.y, view.innerHeight - menu.offsetHeight - MENU_EDGE)),
  };
}
