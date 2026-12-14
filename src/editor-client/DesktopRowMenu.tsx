// The desktop tree's right-click menu: a row's, the empty area's, or a folder header's. A held item
// stays in the list, disabled with its reason beside it, so the owner learns why and how (LF60).
import { Menu, MenuItem } from "@osionos/ui/primitives/Menu";
import React from "react";

import type { ExplorerMenuRequest } from "../features/ide/ui/useExplorerController";
import { clampedMenuPlace, desktopMenuItems, menuKeyStep, type DesktopMenuItemId } from "./desktopMenu";
import { pasteDirOf, type ClipActions } from "./diskClip";

type Props = {
  request: ExplorerMenuRequest;
  /** Why rename and delete are held, or null when they are not. */
  held: string | null;
  /** The folder takes writes; false adds Allow edits… */
  edits: boolean;
  /** Main's clip for this root (MW21); a refusal comes back as its sentence through onClipFailed. */
  clip: ClipActions;
  onClipFailed(line: string): void;
  onAllowEdits(): void;
  onClose(): void;
};

function runOf(request: ExplorerMenuRequest, clip: ClipActions, onClipFailed: (line: string) => void, onAllowEdits: () => void): Record<DesktopMenuItemId, () => void> {
  const told = (work: Promise<void>) => void work.catch((error: unknown) => onClipFailed(error instanceof Error ? error.message : String(error)));
  return {
    newFile: () => request.create("file"),
    newFolder: () => request.create("dir"),
    cut: () => told(clip.cut(request.rel)),
    copy: () => told(clip.copy(request.rel)),
    paste: () => told(clip.paste(pasteDirOf(request.kind, request.rel))),
    duplicate: () => told(clip.duplicate(request.rel)),
    rename: request.rename,
    delete: request.remove,
    allowEdits: onAllowEdits,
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

export const DesktopRowMenu: React.FC<Props> = ({ request, held, edits, clip, onClipFailed, onAllowEdits, onClose }) => {
  const menuRef = React.useRef<HTMLDivElement>(null);
  const reasonId = React.useId();
  const place = useClamped(menuRef, request);
  const items = desktopMenuItems({ row: request.rel !== "", held, edits });
  const run = runOf(request, clip, onClipFailed, onAllowEdits);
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
        {items.map((item) => (
          <MenuItem
            key={item.id}
            destructive={item.id === "delete"}
            aria-disabled={item.disabled ? true : undefined}
            aria-describedby={item.disabled ? reasonId : undefined}
            className={item.disabled ? "cursor-not-allowed opacity-60" : undefined}
            onClick={() => { if (item.disabled) return; close(); run[item.id](); }}
          >
            {item.label}
          </MenuItem>
        ))}
        {reason !== undefined && <p id={reasonId} className="px-3 py-1.5 text-xs text-[var(--osio-fg-muted)]">{reason}</p>}
      </Menu>
    </>
  );
};
