// The desktop tree's right-click menu: a row's, the empty area's, or a folder header's. A held item
// stays in the list, disabled with its reason beside it, so the owner learns why and how (LF60). A
// line parts the groups, as in VS Code (WB3).
import React from "react";

import type { ExplorerMenuRequest } from "../features/ide/ui/useExplorerController";
import { ContextMenu } from "../shared/ui/molecules/ContextMenu";
import { desktopMenuItems, type DesktopMenuItemId, type MenuOs, type MenuRoot } from "./desktopMenu";
import { pasteDirOf, type ClipActions } from "./diskClip";
import { hidesDotFiles, setHidesDotFiles } from "./dotFiles";
import type { PreviewPlacement } from "./filePreview";
import { baseName } from "../features/ide/model/workspacePath";

/** The items main runs from the folder id and the row's rel; no path is built here (LF25). */
export type HostItemId = "reveal" | "openTerminal" | "copyPath" | "copyRelPath" | "openInBrowser" | "serveStart";

type Props = {
  request: ExplorerMenuRequest;
  /** Why rename and delete are held, or null when they are not. */
  held: string | null;
  /** The folder takes writes: true ends the menu with Make read-only, false with Allow edits… */
  edits: boolean;
  /** Main's clip for this root (MW21); a refusal comes back as its sentence through onClipFailed. */
  clip: ClipActions;
  onClipFailed(line: string): void;
  root?: MenuRoot;
  os?: MenuOs;
  onHost(id: HostItemId): void;
  onAllowEdits(): void;
  onMakeReadOnly(): void;
  onMakeFileReadOnly?(rel: string): void;
  onOpenToSide(): void;
  /** Absent where nothing previews (a machine's frame): the items then do nothing. */
  onPreview?(placement: PreviewPlacement, live?: true): void;
  onClose(): void;
};

type Handlers = { clip: ClipActions; onClipFailed(line: string): void; onHost(id: HostItemId): void; onAllowEdits(): void; onMakeReadOnly(): void; onMakeFileReadOnly?(rel: string): void; onOpenToSide(): void; onPreview?(placement: PreviewPlacement, live?: true): void };

export function menuRunners(request: ExplorerMenuRequest, { clip, onClipFailed, onHost, onAllowEdits, onMakeReadOnly, onMakeFileReadOnly, onOpenToSide, onPreview }: Handlers): Record<DesktopMenuItemId, () => void> {
  const told = (work: Promise<void>) => void work.catch((error: unknown) => onClipFailed(error instanceof Error ? error.message : String(error)));
  return {
    open: request.open,
    openToSide: onOpenToSide,
    preview: () => onPreview?.("beside"),
    livePreview: () => onPreview?.("beside", true),
    openInBrowser: () => onHost("openInBrowser"),
    previewFull: () => onPreview?.("here"),
    reveal: () => onHost("reveal"),
    openTerminal: () => onHost("openTerminal"),
    serveStart: () => onHost("serveStart"),
    copyPath: () => onHost("copyPath"),
    copyRelPath: () => onHost("copyRelPath"),
    collapse: request.collapseAll,
    dotFiles: () => setHidesDotFiles(!hidesDotFiles()),
    newFile: () => request.create("file"),
    newFolder: () => request.create("dir"),
    cut: () => told(clip.cut(request.rel)),
    copy: () => told(clip.copy(request.rel)),
    paste: () => told(clip.paste(pasteDirOf(request.kind, request.rel))),
    duplicate: () => told(clip.duplicate(request.rel)),
    rename: request.rename,
    delete: request.remove,
    allowEdits: onAllowEdits,
    makeFileReadOnly: () => onMakeFileReadOnly?.(request.rel),
    makeReadOnly: onMakeReadOnly,
  };
}

export const DesktopRowMenu: React.FC<Props> = ({ request, held, edits, root, os, clip, onClipFailed, onHost, onAllowEdits, onMakeReadOnly, onMakeFileReadOnly, onOpenToSide, onPreview, onClose }) => {
  const items = desktopMenuItems({ row: request.rel !== "", file: request.kind !== "dir", name: baseName(request.rel), held, edits, root, os, dotHidden: hidesDotFiles() })
    .map((item) => (item.id === "delete" ? { ...item, destructive: true } : item));
  const run = menuRunners(request, { clip, onClipFailed, onHost, onAllowEdits, onMakeReadOnly, onMakeFileReadOnly, onOpenToSide, onPreview });
  const close = () => { onClose(); request.restoreFocus(); };
  return <ContextMenu at={request} label="Explorer actions" items={items} onRun={(id) => run[id]()} onClose={close} />;
};
