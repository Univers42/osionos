// The app's half of the desktop files edition's folder frame (ruling 2026-12-11 local folders): main
// serves the editor page at exactly this URL and pins the first frame that loads it (LF2, LF4), so the
// app frames it once with no query. Only the desktop bridge's `localFolders` turns the section on
// (LF22, LF24). The app waits for the frame's ready before posting, because a post on the frame's
// `load` can land before the page's listener exists; it hears only that frame, at the exact origin.
export const DESKTOP_FILES_ORIGIN = "app://files";
export const DESKTOP_FILES_PAGE = `${DESKTOP_FILES_ORIGIN}/index.html`;

export function hasDesktopLocalFolders(scope: { osionosDesktop?: { localFolders?: unknown } } = globalThis as never): boolean {
  return scope.osionosDesktop?.localFolders === true;
}

export function isFromFilesFrame(event: { origin: string; source: unknown }, frame: unknown): boolean {
  return frame != null && event.origin === DESKTOP_FILES_ORIGIN && event.source === frame;
}
