// A file from a folder on this computer, as a tab. The key is opaque: the path lives on the node's
// own page, and the tab holds only what the app may know, the base name.
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import { genId } from "@/widgets/workspace-grid/model/layoutTree";
import { UNSAVED_MARK } from "@/widgets/workspace-grid/model/tabMenu";

const tabPageId = (key: string): string => `machine-file:${key}`;

export function openMachineFile(key: string, title: string, machine?: string): void {
  useWorkspaceLayout.getState().openTab({ tabId: genId("tab"), pageId: tabPageId(key), workspaceId: "", kind: "machine-file", title, fileKey: key, ...(machine ? { machine } : {}) });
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
