// A root's file operations, for the tree. The same core the cloud workspace uses, over the disk.
import { createDiskProvider, DISK_SCHEME, type DiskProvider } from "../features/ide/vfs/diskProvider";
import { isFsError } from "../features/ide/vfs/errors";
import type { MountTable } from "../features/ide/vfs/types";
import type { NodeFsClient } from "../features/ide/vfs/nodeFsClient";
import { parseVPath } from "../features/ide/vfs/vpath";
import { createWorkspaceFileOpsWith, type WorkspaceFileOps } from "../features/ide/model/workspaceFileOps";
import { joinRel, parentOf } from "../features/ide/model/workspacePath";
import { HELD } from "./desktopMenu";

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

/** The same ops, where a write that a read-only folder refuses asks its owner once (`allow`: main's
 *  own box on the desktop) and, on a yes, is sent again. A ReadOnly that names main's reason (`why`)
 *  is not about allowing edits, so it is never a question. */
export function askingToEdit(ops: WorkspaceFileOps, allow: () => Promise<boolean>): WorkspaceFileOps {
  const asking = <Args extends unknown[]>(make: (...args: Args) => Promise<void>) => async (...args: Args): Promise<void> => {
    try {
      await make(...args);
    } catch (error) {
      if (!isFsError(error) || error.code !== "ReadOnly" || error.detail !== undefined || !(await allow())) throw error;
      await make(...args);
    }
  };
  return {
    ...ops,
    createFile: asking(ops.createFile),
    createDir: asking(ops.createDir),
    move: asking(ops.move),
    rename: asking(ops.rename),
    remove: asking(ops.remove),
  };
}

/** The same ops, where rename and delete are sent only while the arm gate holds (LF31, LF60): a
 *  frame steered without a click inside it cannot make main open its box. Create and move are not
 *  held here: create is not gated (LF60), and a move is gated by the drag ledger (LF63). */
export function heldUnlessArmed(ops: WorkspaceFileOps, isArmed: () => boolean): WorkspaceFileOps {
  const held = <Args extends unknown[]>(make: (...args: Args) => Promise<void>) => async (...args: Args): Promise<void> => {
    if (!isArmed()) throw new Error(HELD.unarmed);
    await make(...args);
  };
  return { ...ops, rename: held(ops.rename), remove: held(ops.remove) };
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

/** The desktop's ops, where a rename main answered is told to `onMoved` with the file's new place in
 *  the same folder (WRITES-CONTRACT LF53), and a delete main answered to `onRemoved`, so every open
 *  tab follows its file or looks again (machines-writes ruling MW19). A refusal tells nothing. */
export function tellingRenames(ops: WorkspaceFileOps, tell: { onMoved(from: string, to: string): void; onRemoved(rel: string): void }): WorkspaceFileOps {
  return {
    ...ops,
    async rename(rel, newName) {
      await ops.rename(rel, newName);
      tell.onMoved(rel, joinRel(parentOf(rel), newName));
    },
    async remove(rel) {
      await ops.remove(rel);
      tell.onRemoved(rel);
    },
  };
}
