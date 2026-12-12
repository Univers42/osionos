// The editor page's session inside the desktop files edition (ruling 2026-12-11 local folders, LF4,
// LF11): served at app://files/index.html as the one frame of app://osionos that main pins, it asks
// main for files by POSTs to its own origin and hears the app only from its exact parent origin.
// Main pins one frame, so a file opens in this frame rather than in a second `?view=file` frame.
import { EDITOR_CHANNEL, EDITOR_OPEN_TAB, EDITOR_READY } from "../features/machines/model/editorFrameProtocol";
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

export function startDesktopSession(onAppMessage: (data: unknown) => boolean, onState: (state: NodeFsState) => void, onOpenFile: (key: string) => void): EditorSession {
  window.addEventListener("message", (event) => { if (isFromDesktopApp(event, window.parent)) onAppMessage(event.data); });
  window.parent.postMessage({ type: EDITOR_READY }, DESKTOP_APP_ORIGIN);
  const tell = (message: unknown) => {
    const open = message as { type?: unknown; key?: unknown } | null;
    if (open?.type === EDITOR_OPEN_TAB && typeof open.key === "string") onOpenFile(open.key);
    else window.parent.postMessage(message, DESKTOP_APP_ORIGIN);
  };
  return { client: createDesktopFsClient({ post: postFs, onState }), link: { tell }, peers: new BroadcastChannel(EDITOR_CHANNEL), desktop: true };
}
