// One 3D stage at a time: browsers cap live WebGL contexts (Chromium drops the oldest past 16),
// and two robots on one screen add nothing. The first stage to mount holds the lease; any other
// shows its 2D fallback until the holder unmounts. An external store, so React reads who holds
// it with useSyncExternalStore instead of mirroring it into state from an effect.

let holder: symbol | null = null;
const listeners = new Set<() => void>();

function setHolder(next: symbol | null): void {
  holder = next;
  for (const listener of listeners) listener();
}

/** Take the single WebGL lease for `owner`; returns its release (idempotent), or null when another stage holds it. */
export function acquireStage(owner: symbol = Symbol("bot-stage")): (() => void) | null {
  if (holder) return null;
  setHolder(owner);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    setHolder(null);
  };
}

export function stageHolder(): symbol | null {
  return holder;
}

export function subscribeStage(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export type StageMode = "3d" | "fallback";

export function stageMode({ webgl, reducedMotion, leased }: { webgl: boolean; reducedMotion: boolean; leased: boolean }): StageMode {
  return webgl && !reducedMotion && leased ? "3d" : "fallback";
}
