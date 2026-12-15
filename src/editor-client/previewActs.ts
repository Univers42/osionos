// What a preview's or a file tab's menu asks of the frame that knows the file (HTML live preview HL11/HL12):
// the shell holds only the opaque key and, from a page, the rel main's URL names inside the file's folder.
// The frame alone maps the key to root + rel, so the shell never learns a path.
// Caveat: main's token folder is dirname(realpath) while the key holds the rel as listed; for an HTML
// file reached through a symlinked folder, a sibling rel names the file beside the link, not the target.
import { baseName, joinRel, parentOf } from "../features/ide/model/workspacePath";
import { EDITOR_OPEN_TAB, EDITOR_PREVIEW_ACT, type AppToEditor } from "../features/machines/model/editorFrameProtocol";
import { isPreviewRel } from "../shared/lib/webTab/previewUrl";
import { openerOf, type PreviewSession } from "./filePreview";
import { fileForKey, keyForFile, type DiskFile } from "./fileKeys";

type PreviewActMessage = Extract<AppToEditor, { type: typeof EDITOR_PREVIEW_ACT }>;
type ActHandlers = { reveal(key: string): void; tell(line: string): void };

/** The file `rel` names inside the folder of `file`, or null for a rel that could leave it. */
export function previewSibling(file: DiskFile, rel: string): DiskFile | null {
  return isPreviewRel(rel) ? { root: file.root, rel: joinRel(parentOf(file.rel), rel) } : null;
}

export async function runPreviewAct(session: PreviewSession, message: PreviewActMessage, at: ActHandlers): Promise<void> {
  const file = fileForKey(message.key);
  const target = file && (message.rel === undefined ? file : previewSibling(file, message.rel));
  if (!target) return;
  if (message.action === "source") session.link.tell({ type: EDITOR_OPEN_TAB, key: keyForFile(target), title: baseName(target.rel) });
  else if (message.action === "reveal") at.reveal(keyForFile(target));
  else await openerOf(session, target.root, at.tell)(target.rel, "beside", undefined, message.action === "livePreview");
}
