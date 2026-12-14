// The desktop tree's right-click menu: a row's, the empty area's, or a folder header's. A held item
// stays in the list, disabled with its reason beside it, so the owner learns why and how (LF60). A
// line parts the groups, as in VS Code (WB3).
import { Menu, MenuItem } from "@osionos/ui/primitives/Menu";
import React from "react";

import type { ExplorerMenuRequest } from "../features/ide/ui/useExplorerController";
import { clampedMenuPlace, desktopMenuItems, menuKeyStep, type DesktopMenuItemId, type MenuOs, type MenuRoot } from "./desktopMenu";

/** The items main runs from the folder id and the row's rel; no path is built here (LF25). */
export type HostItemId = "reveal" | "openTerminal" | "copyPath" | "copyRelPath";

type Props = {
  request: ExplorerMenuRequest;
  /** Why rename and delete are held, or null when they are not. */
  held: string | null;
  /** The folder takes writes: true ends the menu with Make read-only, false with Allow edits… */
  edits: boolean;
  root?: MenuRoot;
  os?: MenuOs;
  onHost(id: HostItemId): void;
  onAllowEdits(): void;
  onMakeReadOnly(): void;
  onClose(): void;
};

type Handlers = { onHost(id: HostItemId): void; onAllowEdits(): void; onMakeReadOnly(): void };

export function menuRunners(request: ExplorerMenuRequest, { onHost, onAllowEdits, onMakeReadOnly }: Handlers): Record<DesktopMenuItemId, () => void> {
  return {
    open: request.open,
    reveal: () => onHost("reveal"),
    openTerminal: () => onHost("openTerminal"),
    copyPath: () => onHost("copyPath"),
    copyRelPath: () => onHost("copyRelPath"),
    collapse: request.collapseAll,
    newFile: () => request.create("file"),
    newFolder: () => request.create("dir"),
    rename: request.rename,
    delete: request.remove,
    allowEdits: onAllowEdits,
    makeReadOnly: onMakeReadOnly,
  };
}

/** Keeps the menu inside the window: measured after layout, since its height depends on the items. */
function useClamped(ref: React.RefObject<HTMLDivElement | null>, at: { x: number; y: number }) {
  const [place, setPlace] = React.useState<{ left: number; top: number; maxHeight?: number }>({ left: at.x, top: at.y });
  React.useLayoutEffect(() => {
    if (ref.current) setPlace(clampedMenuPlace({ x: at.x, y: at.y }, ref.current, window));
  }, [ref, at.x, at.y]);
  return place;
}

export const DesktopRowMenu: React.FC<Props> = ({ request, held, edits, root, os, onHost, onAllowEdits, onMakeReadOnly, onClose }) => {
  const menuRef = React.useRef<HTMLDivElement>(null);
  const reasonId = React.useId();
  const place = useClamped(menuRef, request);
  const items = desktopMenuItems({ row: request.rel !== "", file: request.kind !== "dir", held, edits, root, os });
  const run = menuRunners(request, { onHost, onAllowEdits, onMakeReadOnly });
  const reason = items.find((item) => item.reason !== undefined)?.reason;

  const close = () => { onClose(); request.restoreFocus(); };
  const itemsOf = () => [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
  React.useEffect(() => { itemsOf()[0]?.focus(); }, []);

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
      <button type="button" aria-label="Close menu" className="fixed inset-0 cursor-default" onClick={close} />
      <Menu ref={menuRef} aria-label="Explorer actions" className="fixed z-[var(--osio-z-raised)] w-56 overflow-y-auto" style={place} onKeyDown={onKeyDown}>
        {items.map((item, index) => (
          <React.Fragment key={item.id}>
          {index > 0 && items[index - 1]?.group !== item.group && <div role="separator" className="my-1 h-px bg-[var(--osio-border-default)]" />}
          <MenuItem
            destructive={item.id === "delete"}
            aria-disabled={item.disabled ? true : undefined}
            aria-describedby={item.disabled ? reasonId : undefined}
            className={item.disabled ? "cursor-not-allowed opacity-60" : undefined}
            onClick={() => { if (item.disabled) return; close(); run[item.id](); }}
          >
            {item.label}
          </MenuItem>
          </React.Fragment>
        ))}
        {reason !== undefined && <p id={reasonId} className="px-3 py-1.5 text-xs text-[var(--osio-fg-muted)]">{reason}</p>}
      </Menu>
    </>
  );
};
