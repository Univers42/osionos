// The desktop tree's right-click menu: a row's, the empty area's, or a folder header's. A held item
// stays in the list, disabled with its reason beside it, so the owner learns why and how (LF60). A
// line parts the groups, as in VS Code (WB3).
import React from "react";

import type { ExplorerMenuRequest } from "../features/ide/ui/useExplorerController";
import { ContextMenu } from "../shared/ui/molecules/ContextMenu";
import { desktopMenuItems, type DesktopMenuItemId, type MenuOs, type MenuRoot } from "./desktopMenu";

/** The items main runs from the folder id and the row's rel; no path is built here (LF25). */
export type HostItemId = "reveal" | "openTerminal" | "copyPath" | "copyRelPath";

type Props = {
  request: ExplorerMenuRequest;
  /** Why rename and delete are held, or null when they are not. */
  held: string | null;
  /** The folder takes writes; false adds Allow edits… */
  edits: boolean;
  root?: MenuRoot;
  os?: MenuOs;
  onHost(id: HostItemId): void;
  onAllowEdits(): void;
  onOpenToSide(): void;
  onClose(): void;
};

type Handlers = { onHost(id: HostItemId): void; onAllowEdits(): void; onOpenToSide(): void };

export function menuRunners(request: ExplorerMenuRequest, { onHost, onAllowEdits, onOpenToSide }: Handlers): Record<DesktopMenuItemId, () => void> {
  return {
    open: request.open,
    openToSide: onOpenToSide,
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
  };
}

export const DesktopRowMenu: React.FC<Props> = ({ request, held, edits, root, os, onHost, onAllowEdits, onOpenToSide, onClose }) => {
  const items = desktopMenuItems({ row: request.rel !== "", file: request.kind !== "dir", held, edits, root, os })
    .map((item) => (item.id === "delete" ? { ...item, destructive: true } : item));
  const run = menuRunners(request, { onHost, onAllowEdits, onOpenToSide });
  const close = () => { onClose(); request.restoreFocus(); };
  return <ContextMenu at={request} label="Explorer actions" items={items} onRun={(id) => run[id]()} onClose={close} />;
};
