/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   addressRow.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's "Open <address>" row (ADR 0109): text the web tab reads as an address opens
// in a web tab. Plain search only; the prefix modes never see it.
import { normalizeBrowserUrl } from "@/shared/lib/webTab";

import type { PaletteResult } from "../search";

const EXPLICIT_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//iu;

// Caveat: only a bare dotted name with no port that became https (example.com, notes.md) is
// weak: a page or command titled exactly like it keeps Enter. An address typed with a scheme,
// an IP, localhost, a .local name or a port always leads, even over a same-titled page; a
// default port typed out (example.com:443) is dropped by the URL parser and reads as weak, and
// a same-titled page that arrives from the network after the row was drawn moves it down then.
function isStrongAddress(text: string, url: string): boolean {
  if (EXPLICIT_SCHEME.test(text)) return true;
  const parsed = new URL(url);
  return parsed.protocol !== "https:" || parsed.port !== "";
}

const titled = (rows: readonly PaletteResult[], text: string) => {
  const wanted = text.toLowerCase();
  return rows.some((row) => (row.kind === "page" || row.kind === "command") && row.title.trim().toLowerCase() === wanted);
};

/** `rows` with the address row first or last, or unchanged when `term` is not an address. */
export function withAddressRow(term: string, rows: PaletteResult[], open: (url: string) => void): PaletteResult[] {
  const text = term.trim();
  const url = normalizeBrowserUrl(text);
  if (!url) return rows;
  const address: PaletteResult = { id: "web:address", title: `Open ${url}`, subtitle: "In a web tab", kind: "fallback", run: () => open(url) };
  return isStrongAddress(text, url) || !titled(rows, text) ? [address, ...rows] : [...rows, address];
}
