// The app's theme can come before, during or after VS Code starts. Settings are read once when it
// starts, and a repaint needs a running workbench, so a theme that came while it was starting must
// be painted the moment it runs: the owner's Mac terminal stayed black on that race (2026-12-14).
import type { CodeTheme } from "../features/ide/model/codeTheme";

export interface ThemeHolder {
  take(theme: CodeTheme): void;
  current(): CodeTheme | null;
  started(): void;
}

export function themeHolder(repaint: (theme: CodeTheme) => void): ThemeHolder {
  let theme: CodeTheme | null = null;
  let running = false;
  return {
    take(next) {
      theme = next;
      if (running) repaint(next);
    },
    current: () => theme,
    started() {
      running = true;
      if (theme) repaint(theme);
    },
  };
}
