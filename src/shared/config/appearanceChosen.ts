// Which appearance axes this profile set itself (ruling "glass kit 3", G3-10).
import { noticingWriter } from '@/shared/lib/storage-full/noticingWrite';

const writeChosen = noticingWriter('Theme');

const CHOSEN_STORAGE_KEY = "osionos:appearance-chosen";

/** The axes this profile set itself, from 2026-12-14 on. A stored appearance holds every axis, so
 *  it cannot tell a default from a choice; this list can, for a later change of a default
 *  (ruling "glass kit 3", G3-10). A reset forgets it. */
export function readChosenAxes(): string[] {
  try {
    const stored: unknown = JSON.parse(globalThis.localStorage.getItem(CHOSEN_STORAGE_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter((name): name is string => typeof name === "string") : [];
  } catch {
    return [];
  }
}

export function recordChosenAxes(names: string[]) {
  const chosen = new Set(readChosenAxes());
  const before = chosen.size;
  for (const name of names) chosen.add(name);
  if (chosen.size !== before) writeChosen(CHOSEN_STORAGE_KEY, JSON.stringify([...chosen].sort()));
}

export function forgetChosenAxes() {
  writeChosen(CHOSEN_STORAGE_KEY, "[]");
}
