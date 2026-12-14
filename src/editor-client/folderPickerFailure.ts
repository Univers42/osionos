// What the folder picker says when a listing or an add is refused. Fixed text per code, never the
// server's detail: a machine's main answers Unsupported for a folder it keeps closed (hidden or
// system ones, MS22), NoSpace once the machine already shows its cap of folders, and Interrupted
// when its link is not ready or the owner declined main's box.
import { isFsError, type FsErrorCode } from "../features/ide/vfs/errors";
import { BRAND } from "@/shared/config/brand";

const LINES: Partial<Record<FsErrorCode, string>> = {
  PermissionDenied: `This folder cannot be opened here: ${BRAND.name} opens project folders inside your home folder, not your whole home.`,
  Unsupported: "This folder stays closed here: hidden and system folders are not shown.",
  NoSpace: "No more folders can be shown from here. Remove one from the Explorer, then try again.",
  Interrupted: "This did not finish: the connection dropped or the request was declined. Try again.",
};

export const describePickFailure = (error: unknown): string => (isFsError(error) && LINES[error.code]) || "This folder could not be read.";
