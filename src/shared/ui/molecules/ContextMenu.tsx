// A right-click menu at the pointer: kept inside the window, first item focused, arrows move,
// Escape and Tab close and give the focus back; a click in another frame or app closes it too, and a
// right-click outside it opens the menu of what is under the pointer instead. A line parts the groups,
// as in VS Code (WB3). A disabled item stays in the list with its reason under it, so the person learns why (LF60).
// It and its backdrop sit on the popover layer: the sidebar's (z 30) drew over a menu at z-raised.
import { Menu, MenuItem } from "@osionos/ui/primitives/Menu";
import React from "react";

import { returnFocus } from "@/shared/lib/dom/returnFocus";

import { clampedMenuPlace, menuKeyStep, reopenUnder } from "./contextMenuPlace";

export type ContextMenuItem<Id extends string> = { id: Id; label: string; group: number; disabled?: boolean; reason?: string; destructive?: boolean };

type Props<Id extends string> = {
  at: { x: number; y: number; returnTo?: HTMLElement };
  label: string;
  items: readonly ContextMenuItem<Id>[];
  onRun(id: Id): void;
  /** Skip caller restoration when the menu owns the target or the window lost focus. */
  onClose(refocus?: boolean): void;
};

export const POINTER_MENU = "w-max min-w-0! max-w-[min(260px,calc(100vw-16px))] overflow-y-auto overscroll-contain";
export const POINTER_ROW = "h-[var(--osio-control-h-xs)]! px-1.5! py-0! text-[length:calc(var(--osio-font-size-ui)-1px)]!";

export function usePointerMenu(ref: React.RefObject<HTMLDivElement | null>, { x, y }: { x: number; y: number }) {
  React.useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const position = () => {
      const { left, top, maxHeight } = clampedMenuPlace({ x, y }, menu, window);
      Object.assign(menu.style, { left: `${left}px`, top: `${top}px`, maxHeight: `${maxHeight}px` });
    };
    position();
    // Expanding a group can change both dimensions at the bottom-right corner.
    const observer = new ResizeObserver(position);
    observer.observe(menu);
    window.addEventListener("resize", position);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
    };
  }, [ref, x, y]);
}

export function ContextMenu<Id extends string>({ at, label, items, onRun, onClose }: Props<Id>): React.ReactElement {
  const menuRef = React.useRef<HTMLDivElement>(null);
  const reasonId = React.useId();
  usePointerMenu(menuRef, at);
  const reason = items.find((item) => item.reason !== undefined)?.reason;
  const itemsOf = () => [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
  React.useEffect(() => { itemsOf()[0]?.focus(); }, []);
  const close = () => {
    if (!at.returnTo) return onClose();
    onClose(false);
    returnFocus(at.returnTo);
  };
  const onBlur = React.useEffectEvent(() => onClose(false));
  React.useEffect(() => {
    const blurred = () => onBlur();
    window.addEventListener("blur", blurred);
    return () => window.removeEventListener("blur", blurred);
  }, []);
  const onBackdropMenu = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    close();
    reopenUnder({ doc: document, backdrop: event.currentTarget, at: { x: event.clientX, y: event.clientY }, make: (type, init) => new MouseEvent(type, init) });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const all = itemsOf();
    const step = menuKeyStep(event.key, all.indexOf(document.activeElement as HTMLButtonElement), all.length);
    if (step === null) return;
    event.preventDefault();
    if (step === "close") close();
    else all[step]?.focus();
  };

  return (
    <>
      <button type="button" aria-label="Close menu" className="fixed inset-0 z-[var(--osio-z-popover)] cursor-default" onClick={close} onContextMenu={onBackdropMenu} />
      <Menu ref={menuRef} aria-label={label} className={`fixed z-[var(--osio-z-popover)] ${POINTER_MENU}`} onKeyDown={onKeyDown}>
        {items.map((item, index) => (
          <React.Fragment key={item.id}>
            {index > 0 && items[index - 1]?.group !== item.group && <div role="separator" className="my-1 h-px bg-[var(--osio-border-default)]" />}
            <MenuItem
              destructive={item.destructive}
              aria-disabled={item.disabled ? true : undefined}
              aria-describedby={item.disabled ? reasonId : undefined}
              className={item.disabled ? `${POINTER_ROW} cursor-not-allowed opacity-60` : POINTER_ROW}
              onClick={() => { if (item.disabled) return; close(); onRun(item.id); }}
            >
              {item.label}
            </MenuItem>
          </React.Fragment>
        ))}
        {reason !== undefined && <p id={reasonId} className="px-3 py-1.5 text-xs text-[var(--osio-fg-muted)]">{reason}</p>}
      </Menu>
    </>
  );
}
