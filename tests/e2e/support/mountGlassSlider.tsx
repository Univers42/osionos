// Browser-side helper for specs: one RangeInput, held in React state as the app holds its sliders,
// in a fixed box the spec places. Loaded through the Vite dev server, as mountGlassButtons.tsx is.
import React from "react";
import { createRoot } from "react-dom/client";

import { RangeInput } from "@osionos/ui";

export interface SliderBoard {
  /** CSS for the fixed box. */
  style: string;
  min?: number;
  max?: number;
  step?: number;
  start?: number;
}

function Slider({ min = 0, max = 100, step = 1, start = 40 }: SliderBoard) {
  const [value, setValue] = React.useState(start);
  return (
    <label>
      <span>Level</span>
      <RangeInput value={value} min={min} max={max} step={step} onValueChange={setValue} aria-valuetext={`${value} percent`} className="h-8 w-[300px]" data-board-slider="" />
    </label>
  );
}

/** Mounts the slider; returns the unmount. */
export function mountGlassSlider(board: SliderBoard): () => void {
  const host = document.createElement("div");
  host.dataset.sliderBoard = "";
  host.style.cssText = `position:fixed;z-index:60;padding:24px;background:var(--osio-bg-surface);${board.style}`;
  document.body.append(host);
  const root = createRoot(host);
  root.render(<Slider {...board} />);
  return () => {
    root.unmount();
    host.remove();
  };
}
