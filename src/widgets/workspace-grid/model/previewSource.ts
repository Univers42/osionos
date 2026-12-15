// Which file each preview tab shows, and where main's Show Source / Reveal on its page goes (ruling
// html-live-preview HL11). The URL names a token, not the file, so the app keeps the frame's opaque key
// and the machine whose section listed it, in memory like the intents: a restored preview is ended (LP10).
// Main names the page's file relative to the token's folder; the listing frame turns that back into a
// file, so no path ever reaches the app.
import { openAndFocusPanel } from "@/widgets/activity-rail/model/panelFocus";
import { EDITOR_PREVIEW_ACT } from "@/features/machines/model/editorFrameProtocol";
import { folderFrames } from "@/features/machines/model/frameMailboxes";
import { isPreviewRel, type PreviewFileEvent } from "@/shared/lib/webTab";

export interface PreviewFile { key: string; machine: string | undefined; live: boolean }

const previewFiles = new Map<string, PreviewFile>();

export const rememberPreviewFile = (tabId: string, file: PreviewFile) => {
  previewFiles.set(tabId, file);
};

export const previewFileOf = (tabId: string): PreviewFile | undefined => previewFiles.get(tabId);

export const forgetPreviewFile = (tabId: string) => {
  previewFiles.delete(tabId);
};

/** Main's event once it names a tab, a plain relative path and a known action; null otherwise. */
export function readPreviewFileEvent(data: unknown): PreviewFileEvent | null {
  if (typeof data !== "object" || data === null) return null;
  const { tabId, rel, action } = data as Record<string, unknown>;
  if (typeof tabId !== "string" || !isPreviewRel(rel) || (action !== "source" && action !== "reveal")) return null;
  return { tabId, rel, action };
}

/** Opens the Explorer and asks the section that listed the tab's file to act on `rel` beside it;
 *  a tab the app holds no file for is left alone. */
export function routePreviewFile(data: unknown): void {
  const event = readPreviewFileEvent(data);
  const file = event && previewFiles.get(event.tabId);
  if (!event || !file) return;
  openAndFocusPanel("files");
  folderFrames.send(file.machine ?? "", { type: EDITOR_PREVIEW_ACT, key: file.key, rel: event.rel, action: event.action });
}
