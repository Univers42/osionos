// VS Code offers New Terminal and Split Terminal on the terminal editor's right-click only; the dock
// holds several terminals, so the panel's right-click carries the same two (WB3, U1). Same group
// and titles as VS Code's editor-terminal menu (terminalMenus.js, TerminalContextMenuGroup.Create).
import { MenuId, MenuRegistry } from "@codingame/monaco-vscode-api/vscode/vs/platform/actions/common/actions";

const CREATE_GROUP = "1_create";

export function offerCreateInPanelMenu(): void {
  MenuRegistry.appendMenuItems([
    { id: MenuId.TerminalInstanceContext, item: { group: CREATE_GROUP, order: 1, command: { id: "workbench.action.terminal.new", title: "New Terminal" } } },
    { id: MenuId.TerminalInstanceContext, item: { group: CREATE_GROUP, order: 2, command: { id: "workbench.action.terminal.split", title: "Split Terminal" } } },
  ]);
}
