// A root's file operations, for the tree. The same core the cloud workspace uses, over the disk.
import { createDiskProvider, DISK_SCHEME, type DiskProvider } from "../features/ide/vfs/diskProvider";
import { isFsError } from "../features/ide/vfs/errors";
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
  return { ...ops, createFile: asking(ops.createFile), createDir: asking(ops.createDir) };
}
