// The Explorer's row menu outside the desktop app (a machine folder in the web IDE): open a terminal
// in a folder, rename, delete. The desktop menu is DesktopRowMenu.
import React from "react";

import type { ExplorerMenuRequest } from "../features/ide/ui/useExplorerController";

export const RowMenu: React.FC<{ request: ExplorerMenuRequest; onTerminal(): void; onClose(): void }> = ({ request, onTerminal, onClose }) => {
  const item = "flex h-7 w-full items-center rounded-[var(--osio-radius-sm)] px-2 text-left text-sm hover:bg-[var(--osio-bg-hover)]";
  const act = (run: () => void) => () => { onClose(); run(); };
  return (
    <>
      <button type="button" aria-label="Close menu" className="fixed inset-0 cursor-default" onClick={onClose} />
      <div role="menu" className="osio-surface-panel fixed z-[var(--osio-z-raised)] w-44 p-1 text-[var(--osio-fg-default)]" style={{ top: Math.min(request.y, innerHeight - 110), left: Math.min(request.x, innerWidth - 180) }}>
        {request.kind === "dir" && <button type="button" role="menuitem" className={item} onClick={act(onTerminal)}>Open in Terminal</button>}
        <button type="button" role="menuitem" className={item} onClick={act(request.rename)}>Rename</button>
        <button type="button" role="menuitem" className={`${item} text-[var(--osio-danger)]`} onClick={act(request.remove)}>Delete</button>
      </div>
    </>
  );
};
