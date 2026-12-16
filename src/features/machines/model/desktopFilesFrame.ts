// The app's half of the desktop files edition's folder frame (ruling 2026-12-11 local folders): main
// serves the editor page at exactly this URL, isolated from app://osionos (LF2), and binds a session to each
// frame that says hello — the tree, file panes and machine frames, up to a bounded count (LF4). This
// computer frames it with no query; a machine added over SSH frames it with `?machine=<id>`, which the
// page hands to main in its hello (MS26), so the origin the app checks is the same for both. Only the
// desktop bridge's `localFolders` turns the section on (LF22, LF24). The app waits for the frame's ready
// before posting, because a post on the frame's `load` can land before the page's listener exists; it
// hears only that frame, at the exact origin. Import-free so the editor page can read its scope here.
export const DESKTOP_FILES_ORIGIN = "app://files";
export const DESKTOP_FILES_PAGE = `${DESKTOP_FILES_ORIGIN}/index.html`;
// A file pane's editor pastes and copies through the async Clipboard API, which a frame may call only
// when its parent's `allow` grants it. The folder tree and Source Control frames are not granted it:
// their inputs paste natively and their copies go through main.
export const DESKTOP_FILE_FRAME_PERMISSIONS = "clipboard-read; clipboard-write";

const MACHINE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isMachineScope = (value: unknown): value is string => typeof value === "string" && MACHINE_ID.test(value);

// Anything but a machine id reads as this computer, so a mangled query can never name a path to main.
export function machineScopeOf(search: string): string | undefined {
  const machine = new URLSearchParams(search).get("machine");
  return isMachineScope(machine) ? machine : undefined;
}

export function desktopFilesPage(machineId?: string): string {
  return machineId ? `${DESKTOP_FILES_PAGE}?machine=${encodeURIComponent(machineId)}` : DESKTOP_FILES_PAGE;
}

export function hasDesktopLocalFolders(scope: { osionosDesktop?: { localFolders?: unknown } } = globalThis as never): boolean {
  return scope.osionosDesktop?.localFolders === true;
}

export function isFromFilesFrame(event: { origin: string; source: unknown }, frame: unknown): boolean {
  return frame != null && event.origin === DESKTOP_FILES_ORIGIN && event.source === frame;
}
