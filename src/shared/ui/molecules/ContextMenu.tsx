// A right-click menu at the pointer: kept inside the window, first item focused, arrows move,
// Escape and Tab close and give the focus back; a click in another frame or app closes it too, and a
// right-click outside it opens the menu of what is under the pointer instead. A line parts the groups,
// as in VS Code (WB3). A disabled item stays in the list with its reason under it, so the person learns why (LF60).
// It and its backdrop sit on the popover layer: the sidebar's (z 30) drew over a menu at z-raised.
import { Menu, MenuItem } from "@osionos/ui/primitives/Menu";
import React from "react";

import { clampedMenuPlace, menuKeyStep, reopenUnder } from "./contextMenuPlace";

export type ContextMenuItem<Id extends string> = { id: Id; label: string; group: number; disabled?: boolean; reason?: string; destructive?: boolean };

type Props<Id extends string> = {
  at: { x: number; y: number };
  label: string;
  items: readonly ContextMenuItem<Id>[];
  onRun(id: Id): void;
  /** Called on every close, chosen item or not; the caller puts the focus back unless `refocus` is
   *  false: the window lost focus to another frame or app, and taking it back would steal it. */
  onClose(refocus?: boolean): void;
};

/** Keeps the menu inside the window: measured after layout, since its height depends on the items. */
function useClamped(ref: React.RefObject<HTMLDivElement | null>, at: { x: number; y: number }) {
  const [place, setPlace] = React.useState<{ left: number; top: number; maxHeight?: number }>({ left: at.x, top: at.y });
  React.useLayoutEffect(() => {
    if (ref.current) setPlace(clampedMenuPlace({ x: at.x, y: at.y }, ref.current, window));
  }, [ref, at.x, at.y]);
  return place;
}

export function ContextMenu<Id extends string>({ at, label, items, onRun, onClose }: Props<Id>): React.ReactElement {
  const menuRef = React.useRef<HTMLDivElement>(null);
  const reasonId = React.useId();
  const place = useClamped(menuRef, at);
  const reason = items.find((item) => item.reason !== undefined)?.reason;
  const itemsOf = () => [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
  React.useEffect(() => { itemsOf()[0]?.focus(); }, []);
  const onBlur = React.useEffectEvent(() => onClose(false));
  React.useEffect(() => {
    const blurred = () => onBlur();
    window.addEventListener("blur", blurred);
    return () => window.removeEventListener("blur", blurred);
  }, []);
  const onBackdropMenu = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    onClose();
    reopenUnder({ doc: document, backdrop: event.currentTarget, at: { x: event.clientX, y: event.clientY }, make: (type, init) => new MouseEvent(type, init) });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const all = itemsOf();
    const step = menuKeyStep(event.key, all.indexOf(document.activeElement as HTMLButtonElement), all.length);
    if (step === null) return;
    event.preventDefault();
    if (step === "close") onClose();
    else all[step]?.focus();
  };

  return (
    <>
      <button type="button" aria-label="Close menu" className="fixed inset-0 z-[var(--osio-z-popover)] cursor-default" onClick={() => onClose()} onContextMenu={onBackdropMenu} />
      <Menu ref={menuRef} aria-label={label} className="fixed z-[var(--osio-z-popover)] w-56 overflow-y-auto" style={place} onKeyDown={onKeyDown}>
        {items.map((item, index) => (
          <React.Fragment key={item.id}>
            {index > 0 && items[index - 1]?.group !== item.group && <div role="separator" className="my-1 h-px bg-[var(--osio-border-default)]" />}
            <MenuItem
              destructive={item.destructive}
              aria-disabled={item.disabled ? true : undefined}
              aria-describedby={item.disabled ? reasonId : undefined}
              className={item.disabled ? "cursor-not-allowed opacity-60" : undefined}
              onClick={() => { if (item.disabled) return; onClose(); onRun(item.id); }}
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
