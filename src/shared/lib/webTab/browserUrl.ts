/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   browserUrl.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// What a web tab may load (ADR 0110 BD3; contract: docs/superpowers/specs/2026-11-20-simple-browser-
// design.md "Address rules"). This is the page's copy of groot's apps/osionos-electron/desktop-browser-
// url.js; both answer browser-url-cases.json, which is the same file byte for byte. Main checks again
// before a view sees a URL, so this copy decides what the page offers, never what loads.

export const MAX_URL = 2048;
export type AddressRefusal = "not-an-address" | "refused-scheme" | "too-long";
export type AddressReading = { url: string } | { reason: AddressRefusal };

const WEB_SCHEMES = new Set(["http:", "https:"]);
const SCHEME = /^([a-z][a-z0-9+.-]*):(.*)$/isu;
const PORT_ONLY = /^\d{1,5}(?:[/?#]|$)/u;
const IPV4_TEXT = /^\d{1,3}(?:\.\d{1,3}){3}$/u;
const LOCAL_SUFFIX = /\.(?:lan|local|home\.arpa|internal|localhost)$/iu;
const SINGLE_LABEL = /^[a-z0-9-]+$/iu;
const DOTTED_NAME = /^[^.]+(?:\.[^.]+)+$/u;
const LETTERS_TLD = /\.\p{L}{2,}$/u;
const HOST_PORT = /^(\[[0-9a-f:.]+\]|[^:[\]]+)(?::(\d{1,5}))?$/iu;

export function hasUnsafeText(text: string): boolean {
  if (/\s/u.test(text)) return true;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

export function parseUrl(text: string): URL | null {
  try { return new URL(text); } catch { return null; }
}

export function isBrowsableUrl(url: string | URL | null): boolean {
  const parsed = url instanceof URL ? url : typeof url === "string" && url.length <= MAX_URL ? parseUrl(url) : null;
  if (!parsed) return false;
  return WEB_SCHEMES.has(parsed.protocol) && parsed.hostname !== "" && parsed.username === "" && parsed.password === "" && parsed.href.length <= MAX_URL;
}

function hostScheme(host: string, port: string | undefined): "http" | "https" | null {
  if (host.startsWith("[")) return "http";
  if (IPV4_TEXT.test(host) || host.toLowerCase() === "localhost" || LOCAL_SUFFIX.test(host)) return "http";
  if (SINGLE_LABEL.test(host)) return port ? "http" : null;
  return DOTTED_NAME.test(host) && LETTERS_TLD.test(host) ? "https" : null;
}

function schemeFor(text: string): "http" | "https" | null {
  const authority = /^[^/?#]*/u.exec(text)?.[0] ?? "";
  const hostPort = HOST_PORT.exec(authority);
  return hostPort?.[1] ? hostScheme(hostPort[1], hostPort[2]) : null;
}

function candidateFor(trimmed: string): string | AddressRefusal {
  const scheme = SCHEME.exec(trimmed);
  if (scheme?.[1] && !PORT_ONLY.test(scheme[2] ?? "")) {
    return WEB_SCHEMES.has(`${scheme[1].toLowerCase()}:`) ? trimmed : "refused-scheme";
  }
  const prefix = schemeFor(trimmed);
  return prefix ? `${prefix}://${trimmed}` : "not-an-address";
}

export function readAddress(text: string): AddressReading {
  const trimmed = text.trim();
  if (trimmed.length > MAX_URL) return { reason: "too-long" };
  if (trimmed === "" || hasUnsafeText(trimmed)) return { reason: "not-an-address" };
  const candidate = candidateFor(trimmed);
  if (candidate === "refused-scheme" || candidate === "not-an-address") return { reason: candidate };
  const parsed = parseUrl(candidate);
  if (parsed && parsed.href.length > MAX_URL) return { reason: "too-long" };
  return parsed && isBrowsableUrl(parsed) ? { url: parsed.href } : { reason: "not-an-address" };
}

// Caveat: a file-like name whose extension is also a top-level domain (notes.md, setup.sh) reads as
// an address (https://notes.md/); the launcher keeps a page with that exact title first. A single
// word with no port (intranet) is never an address: type it with http:// or a port.
export function normalizeBrowserUrl(text: string): string | null {
  const reading = readAddress(text);
  return "url" in reading ? reading.url : null;
}
