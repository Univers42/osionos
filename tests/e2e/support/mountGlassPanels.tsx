// Browser-side helper for the glassPanelsInteract spec: one board with a menu, a dropdown, a
// popover and a dialog, each asking for the library's popup glass under the app's popup provider,
// and each with a row/button whose action bumps a counter on the host (data-<kind>-count). Loaded
// through the Vite dev server, as mountGlassPopover.tsx is.
import React from "react";
import { createRoot } from "react-dom/client";

import { Dropdown } from "@osionos/ui/primitives/Dropdown";
import { Modal } from "@osionos/ui/primitives/Modal";
import { Popover } from "@osionos/ui/primitives/Popover";
import { GlassPopupProvider } from "@osionos/ui/glass/GlassPopupProvider";
import { TopBarMenu } from "@/widgets/top-bar/ui/TopBarMenu";
import type { MenuGroup } from "@/widgets/top-bar/model/menuTypes";

const SPEEDS = [
  { value: "standard", label: "Standard" },
  { value: "express", label: "Express" },
  { value: "same-day", label: "Same day" },
];

function Board({ host }: { host: HTMLElement }) {
  const bump = (kind: string) => {
    const next = Number(host.dataset[`${kind}Count`] ?? "0") + 1;
    host.dataset[`${kind}Count`] = String(next);
  };

  const menuGroups: MenuGroup[] = [
    {
      id: "board-menu",
      label: "Panel menu",
      items: [
        { id: "menu-run", label: "Run menu action", run: () => bump("menu") },
        { id: "menu-other", label: "Another menu action", run: () => bump("menu") },
      ],
    },
  ];

  const [speed, setSpeed] = React.useState("standard");

  const [popOpen, setPopOpen] = React.useState(false);
  const popAnchor = React.useRef<HTMLButtonElement>(null);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const dialogAnchor = React.useRef<HTMLButtonElement>(null);

  const trigger = "h-10 w-44 rounded-full bg-[var(--osio-bg-surface)] px-4 text-sm font-medium text-[var(--osio-fg-default)]";
  return (
    <div className="flex items-start gap-16">
      <div className="relative" data-panel-trigger="menu">
        <TopBarMenu groups={menuGroups} />
      </div>

      <div data-panel-station="dropdown" className="pt-0">
        <Dropdown
          label="Panel dropdown"
          value={speed}
          options={SPEEDS}
          onChange={(next) => { setSpeed(next); bump("dropdown"); }}
        />
        <span data-board-dropdown={speed} className="sr-only">{speed}</span>
      </div>

      <div className="relative">
        <button ref={popAnchor} type="button" data-panel-trigger="popover" aria-haspopup="menu" aria-expanded={popOpen} onClick={() => setPopOpen((was) => !was)} className={trigger}>
          Panel popover
        </button>
        <Popover anchorRef={popAnchor} open={popOpen} onClose={() => setPopOpen(false)} glass className="w-56 rounded-3xl">
          <button type="button" data-glass-pick="" data-pop-action="" onClick={() => { bump("popover"); setPopOpen(false); }} className="w-full rounded-xl px-3 py-2 text-left text-sm text-[var(--osio-fg-default)]">
            Run popover action
          </button>
        </Popover>
      </div>

      <div className="relative">
        <button ref={dialogAnchor} type="button" data-panel-trigger="dialog" aria-haspopup="dialog" aria-expanded={dialogOpen} onClick={() => setDialogOpen(true)} className={trigger}>
          Panel dialog
        </button>
        <Modal open={dialogOpen} onClose={() => setDialogOpen(false)} title="Panel dialog" glassAnchor={dialogAnchor.current}>
          <div className="p-6">
            <button type="button" data-dialog-action="" onClick={() => { bump("dialog"); setDialogOpen(false); }} className="rounded-xl px-4 py-2 text-sm text-[var(--osio-fg-default)]">
              Run dialog action
            </button>
          </div>
        </Modal>
      </div>
    </div>
  );
}

/** Mounts the board; returns the unmount. */
export function mountGlassPanels(style = "left:40px;top:120px"): () => void {
  const host = document.createElement("div");
  host.dataset.panelsBoard = "";
  host.style.cssText = `position:fixed;z-index:60;padding:24px;${style}`;
  document.body.append(host);
  const root = createRoot(host);
  root.render(<GlassPopupProvider><Board host={host} /></GlassPopupProvider>);
  return () => {
    root.unmount();
    host.remove();
  };
}
