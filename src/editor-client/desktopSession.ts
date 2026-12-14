// The editor page's session inside the desktop files edition (rulings 2026-12-11 local folders,
// 2026-12-13 disk file tabs): served at app://files/index.html as a frame of app://osionos, it asks
// main for files by POSTs to its own origin and hears the app only from its exact parent origin.
// A frame shows the folders until the app names a file to it. Its one query is `?machine=<id>` for a
// computer added over SSH (MS26): main hears it in the hello, and the page then browses that machine
// in its own picker, because main's native box can only show this computer's disk.
import { machineScopeOf } from "../features/machines/model/desktopFilesFrame";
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

/** Only this computer's desktop frame opens a folder in main's native box; every other page uses FolderPicker. */
export const opensFolderNatively = (session: Pick<EditorSession, "desktop" | "machine">): boolean => session.desktop === true && session.machine === undefined;

/** Main's native folder box is a window of its own, so this computer's frame keeps its tree drawn while it is open; a frame remounted meanwhile hears the answer in main's roots broadcast. */
export const showsFolderBrowser = (picking: boolean, session: Pick<EditorSession, "desktop" | "machine">): boolean => picking && !opensFolderNatively(session);

/** A machine's main refuses hidden folders (MS22), so only this computer's picker offers them. */
export const offersHiddenFolders = (session: Pick<EditorSession, "machine">): boolean => session.machine === undefined;

const LOCAL_EMPTY = { title: "No folder open", body: "Open a project from this computer to edit and run it here. Your files stay on this computer.", action: "Open folder" };
/** On the desktop, main's own box confirms a delete (MW15), so the frame draws no question of its own. */
export const confirmsDeleteInFrame = (session: Pick<EditorSession, "desktop">): boolean => session.desktop !== true;

const MACHINE_EMPTY = { title: "No folder shown yet", body: "Choose a folder on this machine to browse and edit it here. Make it read-only from its menu.", action: "Show a folder" };

/** Where a file tab's missing file was: a machine's tab also loses its file when the machine is forgotten. */
export const fileGoneCopy = (session: Pick<EditorSession, "machine">): string =>
  session.machine === undefined ? "It was moved or deleted on this computer." : "It was moved or deleted on that machine, or the machine was removed from the Explorer.";

/** Shown once the bounded rereads (fileReadRetry) gave up on a read main kept interrupting. */
export const FILE_INTERRUPTED = { title: "This file is not answering yet", body: "Its folder is busy or still connecting. ASAP tries again for about two minutes; after that, close this tab and open the file again." };

/** A machine's folders are browsed, not opened to edit and run, so its frame's empty state says so. */
export const emptyFoldersCopy = (session: Pick<EditorSession, "machine">): typeof LOCAL_EMPTY => (session.machine === undefined ? LOCAL_EMPTY : MACHINE_EMPTY);

export function startDesktopSession(onAppMessage: (data: unknown) => boolean, onState: (state: NodeFsState) => void, onCrowded: (crowded: boolean) => void): EditorSession {
  window.addEventListener("message", (event) => { if (isFromDesktopApp(event, window.parent)) onAppMessage(event.data); });
  window.parent.postMessage({ type: EDITOR_READY }, DESKTOP_APP_ORIGIN);
  const tell = (message: unknown) => window.parent.postMessage(message, DESKTOP_APP_ORIGIN);
  const machine = machineScopeOf(location.search);
  const client = createDesktopFsClient({ post: postFs, onState, onCrowded, machine });
  return { client, link: { tell }, peers: new BroadcastChannel(EDITOR_CHANNEL), desktop: true, ...(machine ? { machine } : {}) };
}
