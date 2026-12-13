// The editor page's session inside the desktop files edition (rulings 2026-12-11 local folders,
// 2026-12-13 disk file tabs): served at app://files/index.html as a frame of app://osionos, it asks
// main for files by POSTs to its own origin and hears the app only from its exact parent origin.
// The page has no query to read, so a frame shows the folders until the app names a file to it.
import { EDITOR_CHANNEL, EDITOR_READY } from "../features/machines/model/editorFrameProtocol";
import type { NodeFsState } from "../features/ide/vfs/nodeFsClient";
import { createDesktopFsClient, type FsAnswer } from "./desktopFsClient";
import type { EditorSession } from "./session";

export const DESKTOP_APP_ORIGIN = "app://osionos";
const FS_PATH = "/api/fs";

export const isDesktopFilesPage = (where: { protocol: string; host: string }): boolean => where.protocol === "app:" && where.host === "files";

/** LF11: only the parent that frames this page, at exactly the app's origin, may speak to it. */
export function isFromDesktopApp(event: { origin: string; source: unknown }, parent: unknown): boolean {
  return event.origin === DESKTOP_APP_ORIGIN && event.source === parent;
}

async function postFs(body: Record<string, unknown>): Promise<FsAnswer> {
  const response = await fetch(FS_PATH, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

/** What a frame of the editor page shows: the node's page reads `?view=`, the desktop's waits to be told a file. */
export function editorViewOf(desktop: boolean, queryView: string | null, fileKey: string | null): "file" | "explorer" {
  if (desktop) return fileKey === null ? "explorer" : "file";
  return queryView === "file" ? "file" : "explorer";
}

export function startDesktopSession(onAppMessage: (data: unknown) => boolean, onState: (state: NodeFsState) => void, onCrowded: (crowded: boolean) => void): EditorSession {
  window.addEventListener("message", (event) => { if (isFromDesktopApp(event, window.parent)) onAppMessage(event.data); });
  window.parent.postMessage({ type: EDITOR_READY }, DESKTOP_APP_ORIGIN);
  const tell = (message: unknown) => window.parent.postMessage(message, DESKTOP_APP_ORIGIN);
  return { client: createDesktopFsClient({ post: postFs, onState, onCrowded }), link: { tell }, peers: new BroadcastChannel(EDITOR_CHANNEL), desktop: true };
}
