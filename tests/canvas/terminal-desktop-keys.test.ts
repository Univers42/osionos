// The desktop's terminal keeps Ctrl+Shift+C for Copy. VS Code for the web binds the same chord to New
// Terminal while the terminal is not focused (terminal.web.contribution), so its right-click showed
// New Terminal as Ctrl+Shift+C; the desktop unbinds that one rule and keeps VS Code's Ctrl+Shift+`.
import "./support/vscode-stub-dom.ts";
import test from "node:test";
import assert from "node:assert/strict";

const { KeybindingsRegistry } = await import("@codingame/monaco-vscode-api/vscode/vs/platform/keybinding/common/keybindingsRegistry");
await import("@codingame/monaco-vscode-terminal-service-override/vscode/vs/workbench/contrib/terminal/browser/terminal.web.contribution");
const { DESKTOP_TERMINAL_KEYBINDINGS } = await import("../../src/terminal-client/desktopKeys.ts");

const NEW = "workbench.action.terminal.new";
const C = 33; // KeyCode.KeyC

test("VS Code for the web binds Ctrl+Shift+C to New Terminal, so the unbind below is not vacuous", () => {
  const rules = KeybindingsRegistry.getDefaultKeybindings().filter((rule) => rule.command === NEW);
  assert.ok(rules.some((rule) => rule.keybinding?.chords[0]?.keyCode === C && rule.keybinding.chords[0].shiftKey));
});

test("the desktop unbinds only New Terminal from Ctrl+Shift+C, on every OS", () => {
  const entries = JSON.parse(DESKTOP_TERMINAL_KEYBINDINGS) as { key: string; command: string }[];
  assert.deepEqual(entries.map((entry) => entry.command), [`-${NEW}`, `-${NEW}`]);
  assert.deepEqual(entries.map((entry) => entry.key).sort(), ["cmd+shift+c", "ctrl+shift+c"]);
});
