/** The picker loads on first open, so the gallery and pattern registry stay out of the entry chunk. */

import { lazy, Suspense } from "react";

import type { BackgroundPickerProps } from "./BackgroundPicker";

const Picker = lazy(() => import("./BackgroundPicker"));

export function LazyBackgroundPicker(props: BackgroundPickerProps) {
  return (
    <Suspense fallback={<p role="status" className="text-xs text-[var(--osio-fg-muted)]">Loading backgrounds…</p>}>
      <Picker {...props} />
    </Suspense>
  );
}
