// The panel terminal's right-click offers VS Code's New Terminal and Split Terminal (WB3, U1). VS Code
// registers them on the terminal editor's menu only; the dock holds several terminals, so the
// panel's menu carries them too.
import "./support/vscode-stub-dom.ts";
import test from "node:test";
import assert from "node:assert/strict";

const { MenuId, MenuRegistry } = await import("@codingame/monaco-vscode-api/vscode/vs/platform/actions/common/actions");
const { offerCreateInPanelMenu } = await import("../../src/terminal-client/panelMenu.ts");

const createItems = () =>
  MenuRegistry.getMenuItems(MenuId.TerminalInstanceContext)
    .flatMap((item) => ("command" in item && item.group === "1_create" ? [item.command.id] : []))
    .sort();

test("the panel terminal's right-click offers New Terminal and Split Terminal", () => {
  // VS Code alone puts neither there, so the check below is not vacuous.
  assert.deepEqual(createItems(), []);
  offerCreateInPanelMenu();
  assert.deepEqual(createItems(), ["workbench.action.terminal.new", "workbench.action.terminal.split"]);
});
