// Browser-side helper for specs: the kit's Dropdown inside an open Modal, under the app's popup
// provider (glass kit 4, G4-20: the list opens above the dialog). Loaded through the Vite dev
// server, as mountGlassPopover.tsx is.
import React from "react";
import { createRoot } from "react-dom/client";

import { Dropdown } from "@osionos/ui/primitives/Dropdown";
import { Modal } from "@osionos/ui/primitives/Modal";
import { GlassPopupProvider } from "@osionos/ui/glass/GlassPopupProvider";

const SPEEDS = [
  { value: "standard", label: "Standard" },
  { value: "express", label: "Express" },
  { value: "same-day", label: "Same day" },
];

function Board() {
  const [open, setOpen] = React.useState(true);
  const [speed, setSpeed] = React.useState("standard");
  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Delivery">
      <div data-board-value={speed} className="p-6">
        <Dropdown label="Choose a speed" value={speed} options={SPEEDS} onChange={setSpeed} />
      </div>
    </Modal>
  );
}

/** Mounts the board; returns the unmount. */
export function mountGlassDropdown(): () => void {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  root.render(<GlassPopupProvider><Board /></GlassPopupProvider>);
  return () => {
    root.unmount();
    host.remove();
  };
}
