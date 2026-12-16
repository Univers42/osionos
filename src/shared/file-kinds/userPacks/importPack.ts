/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   importPack.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { sanitiseSvg } from "../svgSanitiser";
import { checkKey, readPack, type Pack } from "./manifest";

// Caveat: FI-13 counts UTF-8 bytes before base64 expansion, including filenames and the manifest
// in the pack budget. Oversized source files are refused even if cleaning would shrink them.
const ICON_BYTES = 64 * 1024;
const PACK_BYTES = 8 * 1024 * 1024;
export const MAX_PACKS = 20;
const PREFIX = "data:image/svg+xml;base64,";
const encoder = new TextEncoder();

export function checkSize(name: string, bytes: number, count: number, total: number) {
  if (bytes > ICON_BYTES) throw new Error(name + " exceeds 64 KiB per icon");
  if (count > 2000) throw new Error(name + " exceeds 2,000 icons per pack");
  if (total > PACK_BYTES) throw new Error(name + " exceeds 8 MiB per pack");
}

function encode(name: string, source: string) {
  try {
    const bytes = encoder.encode(sanitiseSvg(source));
    checkSize(name, bytes.length, 1, bytes.length);
    return { url: PREFIX + btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join("")), size: bytes.length };
  } catch (error) {
    throw new Error(name + " — " + String(error));
  }
}

function collect(files: readonly File[]) {
  const selected = new Map<string, File>();
  let total = 0;
  let count = 0;
  for (const file of files) {
    const key = file.webkitRelativePath?.replace(/^[^/]+\//, "") || file.name;
    checkKey(key);
    if (key !== "manifest.json" && !/\.svg$/i.test(key)) throw new Error("Expected manifest.json or SVG, found " + key);
    if (selected.has(key)) throw new Error("Duplicate file " + key);
    total += file.size;
    if (key !== "manifest.json") count++;
    checkSize(key, key === "manifest.json" ? 0 : file.size, count, total);
    selected.set(key, file);
  }
  return selected;
}

export async function importPack(files: readonly File[]): Promise<Pack> {
  const selected = collect(files);
  const json = selected.get("manifest.json");
  if (!json) throw new Error("Missing manifest.json");
  const manifest = await json.text();
  const icons = new Map<string, string>();
  let total = encoder.encode(manifest).length;
  checkSize("manifest.json", 0, 0, total);
  for (const key of Array.from(selected.keys()).sort()) {
    const file = selected.get(key);
    if (!file || file === json) continue;
    const { url, size } = encode(key, await file.text());
    total += size + encoder.encode(key).length;
    checkSize(key, size, icons.size + 1, total);
    icons.set(key, url);
  }
  const bytes = encoder.encode(JSON.stringify([manifest, Array.from(icons)]));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const id = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const pack = { id, manifest, icons };
  try {
    readPack(pack);
  } catch (error) {
    throw new Error("manifest.json — " + String(error));
  }
  return pack;
}

export function validateIcons(pack: Pack) {
  if (!(pack.icons instanceof Map) || typeof pack.manifest !== "string") throw new Error("Invalid pack");
  checkSize("manifest.json", 0, pack.icons.size, pack.manifest.length);
  let total = encoder.encode(pack.manifest).length;
  checkSize("manifest.json", 0, pack.icons.size, total);
  for (const [key, url] of pack.icons) {
    if (typeof key !== "string" || typeof url !== "string" || !url.startsWith(PREFIX)) throw new Error("Invalid icon");
    checkSize("Icon filenames", 0, pack.icons.size, total + key.length);
    checkKey(key);
    total += encoder.encode(key).length;
    if (url.length > PREFIX.length + 4 * Math.ceil(ICON_BYTES / 3)) throw new Error(key + " exceeds 64 KiB");
    const bytes = Uint8Array.from(atob(url.slice(PREFIX.length)), (char) => char.charCodeAt(0));
    total += bytes.length;
    checkSize(key, bytes.length, pack.icons.size, total);
    if (encode(key, new TextDecoder().decode(bytes)).url !== url) throw new Error("Unsafe icon " + key);
  }
}
