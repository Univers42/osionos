// A root's file operations, for the tree. The same core the cloud workspace uses, over the disk.
import { createDiskProvider, DISK_SCHEME, type DiskProvider } from "../features/ide/vfs/diskProvider";
import { isFsError, type FsErrorCode } from "../features/ide/vfs/errors";
import type { MountTable } from "../features/ide/vfs/types";
import type { NodeFsClient } from "../features/ide/vfs/nodeFsClient";
import { parseVPath } from "../features/ide/vfs/vpath";
import { createWorkspaceFileOpsWith, type WorkspaceFileOps } from "../features/ide/model/workspaceFileOps";

const uriOf = (rootId: string, rel: string): string =>
  `${DISK_SCHEME}://${rootId}/${rel.split("/").filter(Boolean).map(encodeURIComponent).join("/")}`;

export function createDiskOps(client: NodeFsClient, rootId: string): { ops: WorkspaceFileOps; provider: DiskProvider } {
  const provider = createDiskProvider(client, rootId);
  const mounts: MountTable = {
    resolve: (uri) => ({ provider, path: parseVPath(uri) }),
    mounts: () => [{ scheme: DISK_SCHEME, authority: rootId, provider }],
  };
  return { ops: createWorkspaceFileOpsWith(mounts, rootId, uriOf), provider };
}

/** The same ops, where a new file or folder that a read-only folder refuses asks its owner once
 *  (`allow`: main's own box on the desktop) and, on a yes, is made again. */
export function askingToEdit(ops: WorkspaceFileOps, allow: () => Promise<boolean>): WorkspaceFileOps {
  const asking = <Args extends unknown[]>(make: (...args: Args) => Promise<void>) => async (...args: Args): Promise<void> => {
    try {
      await make(...args);
    } catch (error) {
      if (!isFsError(error) || error.code !== "ReadOnly" || !(await allow())) throw error;
      await make(...args);
    }
  };
  return { ...ops, createFile: asking(ops.createFile), createDir: asking(ops.createDir), move: asking(ops.move) };
}

const baseOf = (rel: string): string => rel.split("/").at(-1) ?? rel;

/** The same ops, where a row moved into another folder is told to `onMoved` with its new place.
 *  `send`: the desktop's own move op, where main alone builds the target from the folder and the
 *  row's name (ruling 2026-12-13 amendment E, LF65); absent, the ops' own move is used. */
export function tellingMoves(ops: WorkspaceFileOps, onMoved: (from: string, to: string) => void, send?: (rel: string, toDir: string) => Promise<void>): WorkspaceFileOps {
  return {
    ...ops,
    async move(rel, targetDir) {
      await (send ? send(rel, targetDir) : ops.move(rel, targetDir));
      onMoved(rel, targetDir === "" ? baseOf(rel) : `${targetDir}/${baseOf(rel)}`);
    },
  };
}

// What the tree says after "Could not move …:", per code the desktop's move op answers.
const MOVE_REFUSALS: Partial<Record<FsErrorCode, string>> = {
  AlreadyExists: "that folder already has something with this name.",
  ReadOnly: "this folder is read-only, or the item is a page, which stays where it is.",
  PermissionDenied: "this item or that folder is protected (.git, or a folder that is open on its own).",
  Unsupported: "a folder cannot move into itself, and nothing moves from one disk to another.",
  TooLarge: "the folder holds too much to check before a move (more than 10 000 items).",
  NotFound: "it is no longer there.",
  NotADirectory: "the destination is not a folder.",
  Interrupted: "another question is still open. Answer it, then move again.",
};

/** The same ops, where a refused move says why in a sentence instead of the wire's code. */
export function wordingMoves(ops: WorkspaceFileOps): WorkspaceFileOps {
  return {
    ...ops,
    async move(rel, targetDir) {
      try {
        await ops.move(rel, targetDir);
      } catch (error) {
        const said = isFsError(error) ? MOVE_REFUSALS[error.code] : undefined;
        throw said === undefined ? error : new Error(said, { cause: error });
      }
    },
  };
}
