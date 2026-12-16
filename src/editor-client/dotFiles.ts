// The Explorer's dot-file switch (asap #247): one flag for every tree of the files frames, kept in this
// origin's localStorage so the local and machine trees, in every window, agree. Off by default: a tree
// shows every name but version control's own folders, as before.
export const DOT_FILES_KEY = "asap.explorer.hideDotFiles";

type Store = Pick<Storage, "getItem" | "setItem">;

// A frame whose storage is blocked still works: the switch then reads off and does not stick.
function storeOf(): Store | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const sameFrame = new Set<() => void>();

export function hidesDotFiles(store: Store | null = storeOf()): boolean {
  return store?.getItem(DOT_FILES_KEY) === "1";
}

export function setHidesDotFiles(on: boolean, store: Store | null = storeOf()): void {
  try {
    store?.setItem(DOT_FILES_KEY, on ? "1" : "0");
  } catch {
    // Storage full or refused: the switch holds for this frame's listeners only.
  }
  for (const listener of sameFrame) listener();
}

/** `changed` runs when this frame or another frame of the origin flips the switch (a `storage` event). */
export function onDotFilesChanged(changed: () => void, host: Pick<Window, "addEventListener" | "removeEventListener"> | null = globalThis.window ?? null): () => void {
  const fromOther = (event: StorageEvent) => { if (event.key === DOT_FILES_KEY) changed(); };
  sameFrame.add(changed);
  host?.addEventListener("storage", fromOther as EventListener);
  return () => {
    sameFrame.delete(changed);
    host?.removeEventListener("storage", fromOther as EventListener);
  };
}

/** A listed name is a dot name: hidden while the switch is on. */
export const isDotName = (name: string): boolean => name.startsWith(".");

/** What a desktop tree's provider takes (createDiskOps): the switch, read on every listing. */
export const dotListing = {
  hides: (name: string): boolean => isDotName(name) && hidesDotFiles(),
  onHidesChanged: (changed: () => void): (() => void) => onDotFilesChanged(changed),
};
