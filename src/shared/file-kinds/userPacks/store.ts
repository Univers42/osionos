/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   store.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { readCurrentAppearance, subscribeAppearance } from "@/shared/config/theme";
import { applyLibrary, checkedLibrary, checkedRows, empty, frameLibrary, readLibrary, subscribeLibrary, type Library } from "./library";
import { MAX_PACKS } from "./importPack";
import type { Pack } from "./manifest";
import type { Override } from "../userOverrides";

const STORE = "library";
let connection: Promise<IDBDatabase> | undefined;
let initial: Promise<void> | undefined;

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("osionos-file-icons", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function update(next: Library) {
  applyLibrary(readCurrentAppearance().fileIcons, next);
}

async function load() {
  connection ??= openDatabase();
  const db = await connection;
  const store = db.transaction(STORE).objectStore(STORE);
  const request = store.getAll();
  const values = await new Promise<unknown[]>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const preferences = values.find((item) => item && typeof item === "object" && "active" in item);
  const packs = values.filter((item) => item !== preferences);
  update(checkedLibrary({ ...empty, ...(typeof preferences === "object" ? preferences : {}), packs }));
}

export function startLibrary() {
  if (!initial) {
    update(empty);
    subscribeAppearance(() => update(readLibrary().library));
    initial = load();
  }
  return initial;
}

type Edit = { add: Pack } | { remove: string } | { active: string } | { overrides: Override[] };

function changed(current: Library, edit: Edit): Library {
  if ("add" in edit) {
    const packs = current.packs.filter(({ id }) => id !== edit.add.id);
    if (packs.length >= MAX_PACKS) throw new Error("Import exceeds 20 packs per device");
    return { ...current, packs: [...packs, edit.add], active: edit.add.id };
  }
  if ("remove" in edit) return {
    active: current.active === edit.remove ? "" : current.active,
    packs: current.packs.filter(({ id }) => id !== edit.remove),
    overrides: current.overrides.filter(({ source }) => source !== edit.remove),
  };
  if ("overrides" in edit) return { ...current, overrides: checkedRows(edit.overrides) };
  return { ...current, ...edit };
}

async function save(edit: Edit) {
  await startLibrary();
  const db = await connection;
  if (!db) throw new Error("Icon storage unavailable");
  const next = changed(readLibrary().library, edit);
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Limit of 20 packs per device"));
    store.put({ active: next.active, overrides: next.overrides }, "preferences");
    if ("remove" in edit) store.delete(edit.remove);
    if ("add" in edit) {
      store.put(edit.add, edit.add.id);
      const count = store.count();
      count.onsuccess = () => {
        if (count.result > MAX_PACKS + 1) transaction.abort();
      };
    }
  });
  update(next);
}

let pending = Promise.resolve();
export function editLibrary(edit: Edit) {
  pending = pending.then(() => save(edit), () => save(edit));
  return pending;
}

export function sendLibrary(post: (message: { type: "osionos-editor/icons"; icons: unknown }) => void) {
  void startLibrary().catch(() => undefined);
  let previous: Library | undefined;
  let previousChoice: ReturnType<typeof readCurrentAppearance>["fileIcons"] | undefined;
  const send = () => {
    const { library } = readLibrary();
    const settings = readCurrentAppearance().fileIcons;
    if (previous === library && previousChoice === settings) return;
    previous = library;
    previousChoice = settings;
    post({ type: "osionos-editor/icons", icons: frameLibrary() });
  };
  send();
  return subscribeLibrary(send);
}
