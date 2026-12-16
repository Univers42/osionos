/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   droppedApp.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// What a thing dropped on the Apps desktop says about an app (Apps OS S3, groot ADR 0119 AO42,
// AO43): a link, or a shortcut file that names one. Pure and total: any bytes in, an address and
// a name or a refusal out, never a throw. Nothing is executed, opened or fetched here; a
// shortcut's command line (`Exec=`) is never read.
// Caveat: the binary property list reader looks only at the entries of the top dictionary, which
// is where every shortcut this file knows keeps its address. A shortcut that nests it is refused.

export const DROP_LIMITS = Object.freeze({ bytes: 64 * 1024, name: 80, plistEntries: 4096 });

export type DropRefusal = "too_large" | "unsupported" | "not_a_link" | "no_address" | "bad_address";
export type DroppedApp = { ok: true; url: string; name: string } | { ok: false; reason: DropRefusal };

export const DROP_REFUSAL_MESSAGE: Readonly<Record<DropRefusal, string>> = {
  too_large: "That file is too large to be a shortcut.",
  unsupported: "Drop a link, or a .url, .webloc or .desktop shortcut.",
  not_a_link: "That shortcut starts a program. Only shortcuts to a web address can be added.",
  no_address: "That shortcut names no web address.",
  bad_address: "Only http and https addresses without a password can be added.",
};

const refuse = (reason: DropRefusal): DroppedApp => ({ ok: false, reason });
// Control characters, and format characters: among them the marks that reorder text on screen
// (a name must read as it is stored). Caveat: joiners inside an emoji sequence go too.
const UNSAFE_IN_NAME = /[\p{Cc}\p{Cf}]/gu;

/** A name fit to show: one line, no control or direction marks, at most 80 characters. */
export function cleanAppName(raw: string): string {
  return [...raw.replace(UNSAFE_IN_NAME, " ").replace(/\s+/g, " ").trim()].slice(0, DROP_LIMITS.name).join("").trim();
}

/** The address as an http(s) URL with no credentials, and a name for it (the host when none came with it). */
function accept(address: string, name: string): DroppedApp {
  let url: URL;
  try {
    url = new URL(address.trim());
  } catch {
    return refuse("bad_address");
  }
  if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password || !url.hostname) return refuse("bad_address");
  return { ok: true, url: url.href, name: cleanAppName(name) || url.host };
}

/** A dragged link or pasted text: the first line that is not a comment (text/uri-list, RFC 2483). */
export function parseDroppedText(text: string): DroppedApp {
  if (typeof text !== "string") return refuse("unsupported");
  if (text.length > DROP_LIMITS.bytes) return refuse("too_large");
  const line = text.split(/\r?\n/).map((part) => part.trim()).find((part) => part && !part.startsWith("#"));
  return line ? accept(line, "") : refuse("no_address");
}

function decodeText(bytes: Uint8Array): string {
  // A Windows shortcut saved as "Unicode" is UTF-16 with a byte-order mark.
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  return new TextDecoder("utf-8").decode(bytes).replace(/^\ufeff/, "");
}

/** `key=value` lines of one `[group]` of an INI-like file; later groups and comments are ignored. */
function groupValues(text: string, group: string): Map<string, string> {
  const values = new Map<string, string>();
  let inside = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("[")) {
      inside = line.toLowerCase() === `[${group}]`;
      continue;
    }
    const at = line.indexOf("=");
    if (!inside || at <= 0 || line.startsWith("#") || line.startsWith(";")) continue;
    const key = line.slice(0, at).trim().toLowerCase();
    if (!values.has(key)) values.set(key, line.slice(at + 1).trim());
  }
  return values;
}

const XML_ENTITY: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescapeXml = (text: string): string => text.replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]+);/gi, (whole, name: string) => {
  if (name[0] !== "#") return XML_ENTITY[name.toLowerCase()] ?? whole;
  const code = name[1] === "x" || name[1] === "X" ? Number.parseInt(name.slice(2), 16) : Number.parseInt(name.slice(1), 10);
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
});

/** The string value of a key of an XML property list. No XML is parsed: no entity is ever resolved from a DTD. */
function xmlPlistString(text: string, key: string): string | null {
  const at = text.indexOf(`<key>${key}</key>`);
  if (at < 0) return null;
  const found = /^\s*<string>([^<]*)<\/string>/.exec(text.slice(at + key.length + 11, at + key.length + 11 + 4096));
  return found ? unescapeXml(found[1] ?? "") : null;
}

/** The string values of the top dictionary of a binary property list, or null when the bytes are
 *  not one. Every offset and length is checked against the buffer; nothing recurses. */
function binaryPlistStrings(bytes: Uint8Array): Map<string, string> | null {
  const size = bytes.length;
  if (size < 40) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, size);
  const trailer = size - 32;
  const offsetSize = view.getUint8(trailer + 6);
  const refSize = view.getUint8(trailer + 7);
  const high = (at: number) => view.getUint32(trailer + at);
  if (high(8) || high(16) || high(24) || ![1, 2, 4].includes(offsetSize) || ![1, 2, 4].includes(refSize)) return null;
  const count = view.getUint32(trailer + 12);
  const top = view.getUint32(trailer + 20);
  const table = view.getUint32(trailer + 28);
  if (count === 0 || count > DROP_LIMITS.plistEntries * 2 + 1 || top >= count || table < 8 || table + count * offsetSize > trailer) return null;
  const uint = (at: number, width: number): number => (width === 1 ? view.getUint8(at) : width === 2 ? view.getUint16(at) : view.getUint32(at));
  const offsetOf = (ref: number): number | null => {
    if (ref >= count) return null;
    const offset = uint(table + ref * offsetSize, offsetSize);
    return offset >= 8 && offset < table ? offset : null;
  };
  // An object's kind, its count and where its payload starts; a count of 15 is spelled out in a following integer.
  const head = (offset: number): { kind: number; length: number; start: number } | null => {
    const marker = view.getUint8(offset);
    const length = marker & 0x0f;
    if (length !== 0x0f) return { kind: marker >> 4, length, start: offset + 1 };
    if (offset + 1 >= table) return null;
    const intMarker = view.getUint8(offset + 1);
    const width = 1 << (intMarker & 0x0f);
    if (intMarker >> 4 !== 0x1 || width > 4 || offset + 2 + width > table) return null;
    return { kind: marker >> 4, length: uint(offset + 2, width), start: offset + 2 + width };
  };
  const stringAt = (ref: number): string | null => {
    const offset = offsetOf(ref);
    const info = offset === null ? null : head(offset);
    if (!info || (info.kind !== 0x5 && info.kind !== 0x6)) return null;
    const byteLength = info.kind === 0x5 ? info.length : info.length * 2;
    if (byteLength > DROP_LIMITS.bytes || info.start + byteLength > table) return null;
    return new TextDecoder(info.kind === 0x5 ? "latin1" : "utf-16be").decode(bytes.subarray(info.start, info.start + byteLength));
  };
  const rootOffset = offsetOf(top);
  const root = rootOffset === null ? null : head(rootOffset);
  if (!root || root.kind !== 0xd || root.length > DROP_LIMITS.plistEntries || root.start + root.length * 2 * refSize > table) return null;
  const values = new Map<string, string>();
  for (let index = 0; index < root.length; index += 1) {
    const key = stringAt(uint(root.start + index * refSize, refSize));
    const value = key === null ? null : stringAt(uint(root.start + (root.length + index) * refSize, refSize));
    if (key !== null && value !== null && !values.has(key)) values.set(key, value);
  }
  return values;
}

const isBinaryPlist = (bytes: Uint8Array): boolean => bytes.length >= 8 && String.fromCharCode(...bytes.subarray(0, 6)) === "bplist";

/** One string of a property list, XML or binary. */
function plistString(bytes: Uint8Array, key: string): string | null {
  if (isBinaryPlist(bytes)) return binaryPlistStrings(bytes)?.get(key) ?? null;
  return xmlPlistString(decodeText(bytes), key);
}

const baseName = (fileName: string): string => fileName.replace(/^.*[\\/]/, "").replace(/\.[^.]*$/, "");

/** A dropped shortcut file, by its name and bytes: `.url`, `.webloc`, a `Type=Link` `.desktop`, or
 *  the `Info.plist` of a browser-installed web app. */
export function parseDroppedFile(fileName: string, bytes: Uint8Array): DroppedApp {
  try {
    if (typeof fileName !== "string" || !(bytes instanceof Uint8Array)) return refuse("unsupported");
    if (bytes.length > DROP_LIMITS.bytes) return refuse("too_large");
    const lower = fileName.toLowerCase();
    if (lower.endsWith(".url")) {
      const address = groupValues(decodeText(bytes), "internetshortcut").get("url");
      return address ? accept(address, baseName(fileName)) : refuse("no_address");
    }
    if (lower.endsWith(".webloc")) {
      const address = plistString(bytes, "URL");
      return address ? accept(address, baseName(fileName)) : refuse("no_address");
    }
    if (lower.endsWith(".desktop")) {
      const entry = groupValues(decodeText(bytes), "desktop entry");
      if ((entry.get("type") ?? "").toLowerCase() !== "link") return refuse("not_a_link");
      const address = entry.get("url");
      return address ? accept(address, entry.get("name") ?? baseName(fileName)) : refuse("no_address");
    }
    if (/(^|[\\/])info\.plist$/.test(lower)) {
      const address = plistString(bytes, "CrAppModeShortcutURL");
      if (!address) return refuse("not_a_link");
      return accept(address, plistString(bytes, "CrAppModeShortcutName") ?? plistString(bytes, "CFBundleName") ?? "");
    }
    return refuse("unsupported");
  } catch {
    // Total by contract: bytes this reader did not foresee are a refusal, not a crash.
    return refuse("unsupported");
  }
}
