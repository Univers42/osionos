// Browser-side helper for specs: a control and a Popover asking for the library's popup glass,
// under the app's popup provider, in a fixed box the spec places. Loaded through the Vite dev
// server, as mountGlassSlider.tsx is.
import React from "react";
import { createRoot } from "react-dom/client";

import { Popover } from "@osionos/ui/primitives/Popover";
import { GlassPopupProvider } from "@osionos/ui/glass/GlassPopupProvider";

const ITEMS = ["Standard", "Express", "Same day"];

function Board() {
  const anchor = React.useRef<HTMLButtonElement>(null);
  const [open, setOpen] = React.useState(false);
  const close = React.useCallback(() => setOpen(false), []);
  return (
    <>
      <button ref={anchor} type="button" data-board-anchor="" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((was) => !was)} className="h-10 w-48 rounded-full bg-[var(--osio-bg-surface)] px-5 text-sm font-medium text-[var(--osio-fg-default)]">
        Choose a speed
      </button>
      <Popover anchorRef={anchor} open={open} onClose={close} glass className="w-48 rounded-3xl">
        <div role="menu" aria-label="Speed">
          {ITEMS.map((item, i) => (
            <div key={item} role="menuitem" tabIndex={-1} style={{ "--glass-i": i } as React.CSSProperties} className="rounded-xl px-3 py-2 text-sm text-[var(--osio-fg-default)]">
              {item}
            </div>
          ))}
        </div>
      </Popover>
    </>
  );
}

/** Mounts the board; returns the unmount. */
export function mountGlassPopover(style: string): () => void {
  const host = document.createElement("div");
  host.dataset.popoverBoard = "";
  host.style.cssText = `position:fixed;z-index:60;padding:24px;${style}`;
  document.body.append(host);
  const root = createRoot(host);
  root.render(<GlassPopupProvider><Board /></GlassPopupProvider>);
  return () => {
    root.unmount();
    host.remove();
  };
}
