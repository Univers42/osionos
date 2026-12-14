// Browser-side helper for specs: a board of Buttons under the app's GlassBodyProvider, in a fixed
// box the spec places. Loaded through the Vite dev server, as mountReadme.tsx is.
import React from "react";
import { createRoot } from "react-dom/client";

import { Button, type ButtonTone } from "@osionos/ui";
import { GlassBodyProvider } from "@osionos/ui/glass/GlassBodyProvider";

const TONES: ButtonTone[] = ["default", "primary", "danger"];

export interface Board {
  count: number;
  /** CSS for the fixed box: where it sits, its size, its padding, its overflow. */
  style: string;
  gap?: number;
  /** Empty height after the Buttons, so a box that scrolls can scroll them all out of sight. */
  spacer?: number;
  /** Inline styles for the Buttons, in turn: a fill and a label colour no tone has. */
  paint?: React.CSSProperties[];
}

/** Mounts `count` Buttons, default, primary and danger in turn; returns the unmount. */
export function mountGlassButtons({ count, style, gap = 12, spacer = 0, paint }: Board): () => void {
  const host = document.createElement("div");
  host.dataset.glassBoard = "";
  host.style.cssText = `position:fixed;z-index:60;display:flex;flex-wrap:wrap;align-content:flex-start;gap:${gap}px;background:var(--osio-bg-surface);${style}`;
  document.body.append(host);
  const root = createRoot(host);
  root.render(
    <GlassBodyProvider>
      {Array.from({ length: count }, (_, index) => (
        <Button key={index} tone={TONES[index % TONES.length]} data-board-button={index} style={paint?.[index % paint.length]}>
          Button {index}
        </Button>
      ))}
      {spacer > 0 ? <div style={{ flex: "0 0 100%", height: spacer }} /> : null}
    </GlassBodyProvider>,
  );
  return () => {
    root.unmount();
    host.remove();
  };
}
