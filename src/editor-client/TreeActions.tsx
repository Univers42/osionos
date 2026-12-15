import { ChevronsDownUp, FilePlus, FolderPlus, RefreshCw } from "lucide-react";
import React from "react";

import { IconButton } from "@osionos/ui/atoms/IconButton";

import type { ExplorerAreaHandle } from "../features/ide/ui/WorkspaceExplorer";

// The tree's own actions ride its folder's header, as in VS Code: one row of chrome per folder, not two.
export const TreeActions: React.FC<{ act(run: (tree: ExplorerAreaHandle) => void): void }> = ({ act }) => (
  <>
    <IconButton size="xs" label="New file" onClick={() => act((tree) => tree.newFile())}><FilePlus size={14} /></IconButton>
    <IconButton size="xs" label="New folder" onClick={() => act((tree) => tree.newFolder())}><FolderPlus size={14} /></IconButton>
    <IconButton size="xs" label="Collapse all" onClick={() => act((tree) => tree.collapseAll())}><ChevronsDownUp size={14} /></IconButton>
    <IconButton size="xs" label="Refresh" onClick={() => act((tree) => tree.refresh())}><RefreshCw size={14} /></IconButton>
  </>
);

