// What a tab's opaque key means, kept on the node's own origin so the app can hold a tab for a file
// without ever holding its path (F1). Browsers partition this storage by the app's site, which is
// the scope a tab has anyway.
// Caveat: a browser that blocks storage in a frame loses the keys on reload, and the tab says the
// file must be opened again from the Explorer. The newest 200 are kept.
const STORE = "osionos.disk-files";
const MAX_KEYS = 200;

export type DiskFile = { root: string; rel: string };

/** Said on the frames' own channel after `moveFiles`: every file tab reads its key again. */
export const FILES_MOVED = "files-moved";
/** Said on the same channel after main answered a delete: every file tab reads its file again. */
export const FILES_REMOVED = "files-removed";

function read(): Record<string, DiskFile> {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "{}") as Record<string, DiskFile>;
  } catch {
    return {};
  }
}

const newKey = (): string => [...crypto.getRandomValues(new Uint8Array(12))].map((byte) => byte.toString(36).padStart(2, "0")).join("").slice(0, 24);

/** The key for a file: the same file keeps its key, so a second click reaches the same tab. */
export function keyForFile(file: DiskFile): string {
  const keys = read();
  const known = Object.entries(keys).find(([, value]) => value.root === file.root && value.rel === file.rel)?.[0];
  if (known) return known;
  const key = newKey();
  const kept = Object.entries(keys).slice(-(MAX_KEYS - 1));
  write({ ...Object.fromEntries(kept), [key]: file });
  memory.set(key, file);
  return key;
}

function write(keys: Record<string, DiskFile>): void {
  try {
    localStorage.setItem(STORE, JSON.stringify(keys));
  } catch { /* storage blocked: this document's own keys still hold for this load */ }
}

const memory = new Map<string, DiskFile>();

const movedRel = (rel: string, from: string, to: string): string | null => {
  if (rel === from) return to;
  return rel.startsWith(`${from}/`) ? `${to}${rel.slice(from.length)}` : null;
};

/** After `from` moved to `to` inside `root`: every key of that file, or of a file under that
 *  folder, now means its new place, so an open tab follows its file and a save can never land
 *  on whatever takes the old place (ruling 2026-12-13 amendment E, LF68). */
export function moveFiles(root: string, from: string, to: string): void {
  const follow = (file: DiskFile): DiskFile => {
    const rel = file.root === root ? movedRel(file.rel, from, to) : null;
    return rel === null ? file : { root, rel };
  };
  for (const [key, file] of memory) memory.set(key, follow(file));
  write(Object.fromEntries(Object.entries(read()).map(([key, file]) => [key, follow(file)])));
}

export const fileForKey = (key: string): DiskFile | null => read()[key] ?? memory.get(key) ?? null;
