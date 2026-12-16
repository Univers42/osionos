// The "This computer" header's right-click menu, as VS Code's folder header: adding a folder first,
// then the acts on every folder tree the section shows.
import type { ContextMenuItem } from "@/shared/ui/molecules/ContextMenu";

export type ThisComputerMenuId = "add" | "refresh" | "collapse";

export const thisComputerMenuItems = (): ContextMenuItem<ThisComputerMenuId>[] => [
  { id: "add", label: "Add Folder…", group: 0 },
  { id: "refresh", label: "Refresh", group: 1 },
  { id: "collapse", label: "Collapse All", group: 1 },
];
