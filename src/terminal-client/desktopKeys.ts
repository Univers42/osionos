// The desktop's own keybindings for its terminal page. VS Code for the web binds Ctrl+Shift+C (Cmd on
// macOS) to New Terminal while the terminal is not focused, because a browser takes Ctrl+Shift+`;
// the desktop has no browser in the way, keeps VS Code's Ctrl+Shift+` for New Terminal, and leaves
// Ctrl+Shift+C to Copy alone, which is also what the right-click shows next to each item.
const NEW_TERMINAL = "workbench.action.terminal.new";

export const DESKTOP_TERMINAL_KEYBINDINGS = JSON.stringify([
  { key: "ctrl+shift+c", command: `-${NEW_TERMINAL}` },
  { key: "cmd+shift+c", command: `-${NEW_TERMINAL}` },
]);
