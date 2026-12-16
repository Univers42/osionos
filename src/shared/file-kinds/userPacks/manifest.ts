/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   manifest.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { matchKey } from "../userOverrides";
import type { FileIconLayer, FileIconRef, FolderIconPair } from "../types";

export interface Pack {
  id: string;
  manifest: string;
  icons: Map<string, string>;
}

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function checkKey(key: string) {
  if (!key || key.includes("..") || /[\\:]|^\//.test(key)) throw new Error("Invalid icon key " + key);
}

function entries(value: unknown, field: string) {
  if (value === undefined) return [];
  if (!record(value)) throw new Error("Invalid manifest field " + field);
  return Object.entries(value);
}

export function readPack(pack: Pack) {
  const data: unknown = JSON.parse(pack.manifest);
  if (!record(data) || data.manifestVersion !== 1 || typeof data.name !== "string" || !data.name.trim()) {
    throw new Error("manifest.json requires manifestVersion 1 and a name");
  }
  const icons = new Map<string, FileIconRef>();
  for (const [key, url] of pack.icons) icons.set(key, { kind: "image", url });
  const referenced = new Set<string>();
  const missing = new Set<string>();
  function lookup(key: unknown) {
    if (typeof key !== "string") throw new Error("Expected an icon filename in manifest.json");
    checkKey(key);
    referenced.add(key);
    if (!icons.has(key)) missing.add(key);
    return icons.get(key);
  }
  function pair(value: unknown): FolderIconPair | undefined {
    if (!record(value)) throw new Error("Expected a folder with a closed icon");
    const closed = lookup(value.closed);
    const open = value.open === undefined ? closed : lookup(value.open);
    return closed && { closed, open: open ?? closed };
  }
  return { id: pack.id, name: data.name, icons, missing, referenced, layer: buildLayer(data, lookup, pair) };
}

function buildLayer(
  data: Record<string, unknown>,
  lookup: (key: unknown) => FileIconRef | undefined,
  pair: (value: unknown) => FolderIconPair | undefined,
): FileIconLayer {
  const byName = new Map<string, FileIconRef>();
  const byExtension = new Map<string, FileIconRef>();
  const byCompound = new Map<string, FileIconRef>();
  const folders = new Map<string, FolderIconPair>();
  for (const [name, file] of entries(data.names, "names")) {
    checkKey(name);
    const icon = lookup(file);
    if (icon) byName.set(matchKey("name", name), icon);
  }
  for (const [name, file] of entries(data.extensions, "extensions")) {
    checkKey(name);
    const key = matchKey("extension", name);
    const icon = lookup(file);
    if (icon) (key.includes(".") ? byCompound : byExtension).set(key, icon);
  }
  for (const [name, files] of entries(data.folders, "folders")) {
    checkKey(name);
    const folder = pair(files);
    if (folder) folders.set(matchKey("folder", name), folder);
  }
  return {
    byName, byExtension, byCompound, folders,
    genericFile: data.default === undefined ? undefined : lookup(data.default),
    genericFolder: data.defaultFolder === undefined ? undefined : pair(data.defaultFolder),
  };
}
