// A file from a folder on this computer, as a tab. The key is opaque: the path lives on the node's
// own page, and the tab holds only what the app may know, the base name.
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import { genId, type WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";
import { UNSAVED_MARK } from "@/widgets/workspace-grid/model/tabMenu";

const tabPageId = (key: string): string => `machine-file:${key}`;

const fileTab = (key: string, title: string, machine?: string): WorkspaceTab =>
  ({ tabId: genId("tab"), pageId: tabPageId(key), workspaceId: "", kind: "machine-file", title, fileKey: key, ...(machine ? { machine } : {}) });

export function openMachineFile(key: string, title: string, machine?: string): void {
  useWorkspaceLayout.getState().openTab(fileTab(key, title, machine));
}

// ponytail: always a new pane to the right of the active one, where VS Code reuses a group already
// there; upgrade by looking up the active pane's right-hand neighbour once someone asks.
export function openMachineFileToSide(key: string, title: string, machine?: string): void {
  const layout = useWorkspaceLayout.getState();
  layout.splitWith(layout.activePaneId, "row", fileTab(key, title, machine), "after");
}

// A restored tab can name a machine before the list is read, or one since forgotten: it then
// says only that the file is elsewhere, never this computer.
export function fileFrameTitle(machine: string | undefined, machines: readonly { id: string; label: string }[]): string {
  if (machine === undefined) return "File on this computer";
  const label = machines.find((listed) => listed.id === machine)?.label;
  return label ? `File on ${label}` : "File on another computer";
}

export function markMachineFile(key: string, title: string, dirty: boolean): void {
  useWorkspaceLayout.getState().updateTabsForPage(tabPageId(key), { title: dirty ? `${UNSAVED_MARK}${title}` : title });
}
