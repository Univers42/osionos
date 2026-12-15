// A file from a folder on this computer, as a tab. The key is opaque: the path lives on the node's
// own page, and the tab holds only what the app may know, the base name.
import { useIdeRevealBus } from "@/features/ide/model/ideRevealBus";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import { genId, type WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";
import { UNSAVED_MARK } from "@/widgets/workspace-grid/model/tabMenu";

export const fileTabPageId = (key: string): string => `machine-file:${key}`;

/** The line a Problems click asked this file's tab to show, taken once. */
export function takeFileReveal(key: string): { line: number; col: number } | null {
  const pending = useIdeRevealBus.getState().consume(fileTabPageId(key));
  return pending && { line: pending.line, col: pending.col };
}

const fileTab = (key: string, title: string, machine?: string): WorkspaceTab =>
  ({ tabId: genId("tab"), pageId: fileTabPageId(key), workspaceId: "", kind: "machine-file", title, fileKey: key, ...(machine ? { machine } : {}) });

// Main's reason this file is not shown in a web tab, until its pane takes it (groot ADR 0113 BF44).
// Not on the tab: a restored tab asks nothing and opens in the editor.
const pendingWhys = new Map<string, string>();

/** The reason the Explorer's click carried for this file, taken once. */
export function takeFileWhy(key: string): string | null {
  const why = pendingWhys.get(key) ?? null;
  pendingWhys.delete(key);
  return why;
}

const holdWhy = (key: string, why: string | undefined): void => {
  if (why === undefined) pendingWhys.delete(key);
  else pendingWhys.set(key, why);
};

export function openMachineFile(key: string, title: string, machine?: string, why?: string): void {
  holdWhy(key, why);
  useWorkspaceLayout.getState().openTab(fileTab(key, title, machine));
}

// ponytail: always a new pane to the right of the active one, where VS Code reuses a group already
// there; upgrade by looking up the active pane's right-hand neighbour once someone asks.
export function openMachineFileToSide(key: string, title: string, machine?: string, why?: string): void {
  holdWhy(key, why);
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
  useWorkspaceLayout.getState().updateTabsForPage(fileTabPageId(key), { title: dirty ? `${UNSAVED_MARK}${title}` : title });
}
