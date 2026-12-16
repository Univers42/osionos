// The picture main sends of an app's page as its view hides (ruling apps-os AO30): what the
// pane shows under an overlay and while a discarded app loads again. Held in memory only.
// Caveat: three pictures are kept, least recently pictured first out (a decoded full-window
// picture is about 16 MB on a Retina display); a fourth app shows its name instead.
import { useSyncExternalStore } from "react";
import { desktopBrowserBridge } from "./browserBackend";

export const SNAPSHOT_LIMIT = 3;
const JPEG = "image/jpeg";

export interface SnapshotDeps {
  /** A URL for the bytes, and its release. */
  createUrl: (bytes: Uint8Array) => string;
  revokeUrl: (url: string) => void;
  /** Resolves once the picture can be painted without a decode on the way. */
  decode: (url: string) => Promise<void>;
}

export interface SnapshotStore {
  /** Main's message; anything that is not a tab id with bytes is ignored. */
  take(message: unknown): Promise<void>;
  get(tabId: string): string | null;
  drop(tabId: string): void;
  subscribe(listener: () => void): () => void;
}

const browserDeps: SnapshotDeps = {
  createUrl: (bytes) => URL.createObjectURL(new Blob([bytes as BlobPart], { type: JPEG })),
  revokeUrl: (url) => URL.revokeObjectURL(url),
  decode: (url) => {
    const image = new Image();
    image.src = url;
    return image.decode();
  },
};

export function createSnapshotStore(deps: SnapshotDeps = browserDeps, limit = SNAPSHOT_LIMIT): SnapshotStore {
  // Insertion order is age: the first key is the least recently pictured.
  const urls = new Map<string, string>();
  const listeners = new Set<() => void>();
  const tell = () => { for (const listener of listeners) listener(); };
  const release = (tabId: string) => {
    const url = urls.get(tabId);
    if (url === undefined) return false;
    urls.delete(tabId);
    deps.revokeUrl(url);
    return true;
  };
  return {
    async take(message) {
      const { tabId, jpeg } = (message ?? {}) as { tabId?: unknown; jpeg?: unknown };
      if (typeof tabId !== "string" || !(jpeg instanceof Uint8Array) || jpeg.byteLength === 0) return;
      const url = deps.createUrl(jpeg);
      try {
        await deps.decode(url);
      } catch {
        // Bytes that are not a picture show nothing: the pane keeps the app's name.
        deps.revokeUrl(url);
        return;
      }
      release(tabId);
      urls.set(tabId, url);
      while (urls.size > limit) release(urls.keys().next().value as string);
      tell();
    },
    get: (tabId) => urls.get(tabId) ?? null,
    drop(tabId) { if (release(tabId)) tell(); },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

let shared: SnapshotStore | null = null;
/** The page's one store, fed by the desktop once; a plain browser or an older desktop sends nothing. */
export function appSnapshots(): SnapshotStore {
  if (shared) return shared;
  const store = createSnapshotStore();
  desktopBrowserBridge()?.onSnapshot?.((message) => { void store.take(message); });
  shared = store;
  return store;
}

/** The picture of this tab's app, or null. */
export function useAppSnapshot(tabId: string): string | null {
  const store = appSnapshots();
  return useSyncExternalStore(store.subscribe, () => store.get(tabId), () => null);
}
