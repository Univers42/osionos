/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   library.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { CLASSIC_LAYER } from "../packs/classic";
import { EMOJI_LAYER } from "../packs/emoji";
import { DEFAULT_FILE_ICONS, parseFileIcons, type FileIconsSetting } from "../settings";
import type { FileIconLayer, FileIconRef } from "../types";
import { isEmoji, overrideLayer, type Catalogue, type Override } from "../userOverrides";
import { MAX_PACKS, validateIcons } from "./importPack";
import { readPack, record, type Pack } from "./manifest";

export interface Library {
  active: string;
  overrides: Override[];
  packs: Pack[];
}

export const empty: Library = { active: "", overrides: [], packs: [] };
const hash = /^[a-f0-9]{64}$/;
const listeners = new Set<() => void>();
let choice = DEFAULT_FILE_ICONS;
let library = empty;
let packs: ReturnType<typeof readPack>[] = [];
let modern: { layer: FileIconLayer; icons: Catalogue } | undefined;

function catalogue(layer: FileIconLayer) {
  const icons = new Map<string, FileIconRef>();
  if (layer === CLASSIC_LAYER) icons.set("file-text", { kind: "glyph", glyph: "file-text" });
  const add = (icon?: FileIconRef) => {
    if (icon?.kind === "glyph") icons.set(icon.glyph, icon);
    if (icon?.kind === "emoji") icons.set(icon.char, icon);
  };
  add(layer.genericFile);
  add(layer.genericFolder?.closed);
  add(layer.genericFolder?.open);
  layer.byName?.forEach(add);
  layer.byExtension?.forEach(add);
  layer.folders?.forEach(({ closed }) => add(closed));
  return icons;
}

const classic = { layer: CLASSIC_LAYER, icons: catalogue(CLASSIC_LAYER) };
const emoji = { layer: EMOJI_LAYER, icons: catalogue(EMOJI_LAYER) };

function buildLook() {
  const imported = packs.find(({ id }) => id === library.active);
  const pack = library.active ? "modern" : choice.pack;
  const builtIn = pack === "classic" ? classic : pack === "emoji" ? emoji : modern;
  const active = imported ?? builtIn;
  const sources = new Map(packs.map(({ id, icons }) => [id, icons]));
  const icons = active?.icons ?? new Map<string, FileIconRef>();
  const layers = [overrideLayer(library.overrides, icons, sources)];
  if (active && active !== classic) layers.push(active.layer);
  layers.push(CLASSIC_LAYER);
  return { layers, icons, packs, library, imported, variant: choice.variant, needsModern: !active };
}

let look = buildLook();
export const readLibrary = () => look;
export function subscribeLibrary(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function refresh() {
  look = buildLook();
  listeners.forEach((notify) => notify());
}

// Caveat: each origin holds its own layer until reload. A failed chunk leaves
// Classic visible and the next request can retry.
let modernLoading: Promise<void> | undefined;
export function requestModern() {
  modernLoading ??= import("../packs/modern/index").then(({ MODERN_LAYER, MODERN_ICONS }) => {
    modern = { layer: MODERN_LAYER, icons: MODERN_ICONS };
    refresh();
  }, () => { modernLoading = undefined; });
}

export function applyLibrary(settings: FileIconsSetting, next: Library) {
  if (library === next && choice.pack === settings.pack && choice.variant === settings.variant) return;
  if (library.packs !== next.packs) packs = next.packs.map(readPack);
  library = next;
  choice = settings;
  refresh();
}

function validRow(row: unknown): row is Override {
  if (!record(row) || typeof row.value !== "string" || typeof row.icon !== "string" || typeof row.source !== "string") return false;
  // Caveat: exceptionally long filenames and icon IDs are excluded from frame messages.
  if (!row.value || !row.icon || row.value.length > 4096 || row.icon.length > 4096) return false;
  if (row.match !== "extension" && row.match !== "name" && row.match !== "folder") return false;
  return row.source === "emoji" ? isEmoji(row.icon) : row.source === "active" || hash.test(row.source);
}

export function checkedRows(rows: unknown): Override[] {
  // Caveat: very large override lists are rejected to bound message processing in each frame.
  if (!Array.isArray(rows) || rows.length > 2000 || !Array.from(rows).every(validRow)) {
    throw new Error("Expected up to 2,000 valid overrides");
  }
  return rows.map(({ match, value, source, icon }: Override) => ({ match, value, source, icon }));
}

export function checkedLibrary(data: unknown): Library {
  if (!record(data) || typeof data.active !== "string" || (data.active && !hash.test(data.active))) throw new Error("Invalid selection");
  if (!Array.isArray(data.packs) || data.packs.length > MAX_PACKS) throw new Error("Limit of 20 packs per device");
  const overrides = checkedRows(data.overrides);
  const packs = Array.from(data.packs).map((item: unknown) => {
    if (!record(item) || typeof item.id !== "string" || !hash.test(item.id)
      || typeof item.manifest !== "string" || !(item.icons instanceof Map)) throw new Error("Invalid icon set");
    const pack: Pack = { id: item.id, manifest: item.manifest, icons: item.icons };
    validateIcons(pack);
    return pack;
  });
  return { active: data.active, overrides, packs };
}

export function receiveLibrary(data: unknown) {
  if (!record(data)) return;
  const settings = parseFileIcons(data);
  if (settings.pack !== data.pack || settings.variant !== data.variant) return;
  try {
    applyLibrary(settings, checkedLibrary(data));
  } catch {
    // A malformed frame message must leave the last valid look intact.
  }
}

export function frameLibrary() {
  const refs = new Map<string, Set<string>>();
  if (look.imported) refs.set(library.active, new Set(look.imported.referenced));
  for (const { source, icon } of library.overrides) {
    const id = source === "active" ? library.active : source;
    const keys = refs.get(id) ?? new Set<string>();
    keys.add(icon);
    refs.set(id, keys);
  }
  const selected: Pack[] = [];
  for (const pack of library.packs) {
    const keys = refs.get(pack.id);
    if (keys) selected.push({
      ...pack, manifest: pack.id === library.active ? pack.manifest : JSON.stringify({ manifestVersion: 1, name: pack.id }),
      icons: new Map(Array.from(pack.icons).filter(([key]) => keys.has(key))),
    });
  }
  return { ...choice, ...library, packs: selected };
}

let frame = false;
export function markFilesFrame() {
  frame = true;
}

let loading: Promise<void> | undefined;
export function subscribeIcons(listener: () => void) {
  const stop = subscribeLibrary(listener);
  if (!frame) {
    loading ??= import("./store").then(({ startLibrary }) => startLibrary()).catch(() => undefined);
  }
  return stop;
}
