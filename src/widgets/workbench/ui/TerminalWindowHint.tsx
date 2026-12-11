// ASAP Local's Terminal tab. The shell is a window of its own (groot F14 T1-T4), so the tab offers
// to open it; the key stays as the way in that needs no click.
import React from "react";

import { isMacPlatform } from "@/features/ide/model/previewKeys";
import { openTerminalWindow } from "@/widgets/workbench/model/terminalWindow";

export const TerminalWindowHint: React.FC = () => {
  const key = typeof navigator !== "undefined" && isMacPlatform(navigator.userAgent) ? "⌘⇧X" : "Ctrl+Shift+X";
  return (
    <div data-testid="terminal-window-hint" className="flex min-h-0 flex-1 flex-wrap content-start items-center gap-2 px-3 py-2 text-xs text-[var(--osio-code-fg-muted)]">
      <span>Your terminal opens in its own window.</span>
      <button type="button" data-testid="terminal-window-open" onClick={() => { openTerminalWindow(); }}
        className="osio-code-btn rounded-sm border border-[var(--osio-code-border)] px-2 py-1 text-[var(--osio-code-fg)]">
        Open terminal
      </button>
      <span>or press <kbd className="font-mono text-[var(--osio-code-fg)]">{key}</kbd></span>
    </div>
  );
};
