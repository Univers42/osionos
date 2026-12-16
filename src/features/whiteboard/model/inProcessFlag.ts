import { IS_LOCAL_FILES_EDITION } from "@/shared/api/client";
import { isFeatureFlagEnabled } from "@/shared/config/featureFlags";

/** The whiteboard drawn in this page (`@hydrawn/board`, vendored) instead of framed from
 *  hydrawn's origin. Default OFF on the web until it matches the frame: it loads hydrawn's code
 *  into osionos' own origin, saving through the bridge with the whiteboard token only. Default
 *  ON in ASAP Local, which has no whiteboard service to frame: there the flag is the kill-switch.
 *  Set it with `?osio.whiteboard.inprocess=1|0`, the same-named localStorage key, or
 *  `VITE_OSIO_WHITEBOARD_INPROCESS`. */
export function isInProcessWhiteboardEnabled(localFilesEdition = IS_LOCAL_FILES_EDITION): boolean {
  return isFeatureFlagEnabled("osio.whiteboard.inprocess", localFilesEdition);
}

/** ASAP Local draws every board in the app and keeps it as a file in the workspace folder
 *  (groot apps/osionos-electron/native/localBoards.mjs): the tab, the gallery and the block. */
export function isWhiteboardDrawnInApp(localFilesEdition = IS_LOCAL_FILES_EDITION): boolean {
  return localFilesEdition && isInProcessWhiteboardEnabled(localFilesEdition);
}
