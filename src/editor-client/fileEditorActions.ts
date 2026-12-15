// The file editor's own right-click items beside Monaco's (ruling workbench WB3, design U1): VS Code's
// path items, its two reveals and the terminal there. The host ones are main's ops on root + rel (LF25);
// "Reveal in Explorer View" asks the app, which knows which section lists the file.
import React from "react";

import { EDITOR_REVEAL_IN_EXPLORER, type FrameHostItem } from "../features/machines/model/editorFrameProtocol";
import { agentOs, revealLabel, type HostOs } from "../shared/lib/hostOs";
import { isHtmlName } from "../shared/lib/webTab/previewUrl";
import { hostItemsOf } from "./desktopHostActions";
import type { DiskFile } from "./fileKeys";
import { openerOf } from "./filePreview";
import type { EditorSession } from "./session";

export type FileActionId = FrameHostItem | "revealInExplorer" | "openPreview" | "openLivePreview";
type Item = { id: FileActionId; label: string; group: string };
type Action = { id: string; label: string; contextMenuGroupId: string; contextMenuOrder: number; run(): void };
type ActionHost = { addAction(action: Action): { dispose(): void } };

// Monaco sorts its menu groups by name, so these land after its "9_cutcopypaste".
const PATH_GROUP = "9_path";
const TERMINAL_GROUP = "9_terminal";
const PREVIEW_GROUP = "9_preview";

const PREVIEW_ITEMS: Item[] = [
  { id: "openPreview", label: "Open Preview to the Side", group: PREVIEW_GROUP },
  { id: "openLivePreview", label: "Open Live Preview", group: PREVIEW_GROUP },
];

/** `html`: the file is a page, so its editor offers its preview and its live preview (HL12). */
export const fileActionItems = (os: HostOs, html = false): Item[] => [
  ...(html ? PREVIEW_ITEMS : []),
  { id: "copyPath", label: "Copy Path", group: PATH_GROUP },
  { id: "copyRelPath", label: "Copy Relative Path", group: PATH_GROUP },
  { id: "reveal", label: revealLabel(os), group: PATH_GROUP },
  { id: "revealInExplorer", label: "Reveal in Explorer View", group: PATH_GROUP },
  { id: "openTerminal", label: "Open in Integrated Terminal", group: TERMINAL_GROUP },
];

/** Adds the items to one editor; the returned function takes them away again. */
export function addFileActions(host: ActionHost, os: HostOs, run: (id: FileActionId) => void, html = false): () => void {
  const added = fileActionItems(os, html).map((item, order) => host.addAction({
    id: `osionos.file.${item.id}`,
    label: item.label,
    contextMenuGroupId: item.group,
    contextMenuOrder: order,
    run: () => run(item.id),
  }));
  return () => { for (const action of added) action.dispose(); };
}

/** The items on this file's editor: the file is read at run time, so a renamed file is named as it is now. */
export function useFileEditorActions(
  editorRef: React.RefObject<ActionHost | null>,
  at: { session: EditorSession; file: DiskFile; fileKey: string; tell(line: string): void },
): void {
  const now = React.useRef(at);
  React.useEffect(() => { now.current = at; });
  // A rename to or from .html re-adds the items, so the preview rows follow the file's name.
  const html = isHtmlName(at.file.rel);
  React.useEffect(() => {
    const instance = editorRef.current;
    if (!instance) return undefined;
    return addFileActions(instance, agentOs(), (id) => {
      const { session, file, fileKey, tell } = now.current;
      if (id === "revealInExplorer") session.link.tell({ type: EDITOR_REVEAL_IN_EXPLORER, key: fileKey });
      else if (id === "openPreview" || id === "openLivePreview") void openerOf(session, file.root, tell)(file.rel, "beside", undefined, id === "openLivePreview");
      else void hostItemsOf(session, file.root, tell)(id, file.rel);
    }, html);
  }, [editorRef, html]);
}
