// An .omd file's page in the desktop files edition (groot ADR 0100). Main alone decides whether a
// folder is a workspace, in its own box, and names the page a file is; this page asks, tells the
// app which page to open (LF45: by the id the page API serves, never a path) and words a refusal.
import { EDITOR_OPEN_PAGE } from "../features/machines/model/editorFrameProtocol";
import type { DiskFile } from "./fileKeys";
import type { EditorSession } from "./session";

/** Why main did not open a folder as a workspace (LF39-LF41); null when the person said no in main's box. */
export function workspaceRefusal(reason: string, folder: string): string | null {
  if (reason === "declined") return null;
  if (reason === "overlap") return `${folder} contains or sits inside another workspace folder, so it cannot be a workspace too.`;
  if (reason === "too_large") return `${folder} holds too many files to open as a workspace. Open a smaller folder inside it.`;
  if (reason === "busy") return "Another question from ASAP is still open. Answer it, then try again.";
  return `${folder} could not be opened as a workspace.`;
}

type Asker = Pick<EditorSession, "client" | "link">;

/** Tells the app to open `file` as a page, if main names one. False: the folder view opens it as text. */
export async function openKnownPage({ client, link }: Asker, file: DiskFile): Promise<boolean> {
  const named = await client.request("pageOf", { root: file.root, rel: file.rel }).catch(() => null);
  if (typeof named?.pageId !== "string") return false;
  link.tell({ type: EDITOR_OPEN_PAGE, pageId: named.pageId });
  return true;
}

/** Opens `file` as a page, asking for its folder to become a workspace first. The answer is a sentence to show, or null. */
export async function openAsPage(session: Asker, file: DiskFile): Promise<string | null> {
  const asked = await session.client.request("asWorkspace", { root: file.root }).catch(() => null);
  if (typeof asked?.workspaceId !== "string") return workspaceRefusal(typeof asked?.refused === "string" ? asked.refused : "unavailable", "This folder");
  // A linked file, or one past the folder's page limit, is listed but is no page.
  return (await openKnownPage(session, file)) ? null : "This file cannot open as a page. It stays editable here as text.";
}
