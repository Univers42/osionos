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

// The launcher's "Open <address>" row (ADR 0110): text the web tab reads as an address opens
// in a web tab. Plain search only; the prefix modes never see it.
import { normalizeBrowserUrl } from "@/shared/lib/webTab";

import type { PaletteResult } from "../search";

const EXPLICIT_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//iu;

// Caveat: only a bare dotted name with no port that became https (example.com, notes.md) is
// weak. It leads only once the pages have settled and no page, command title or command alias
// matches it exactly; before that it sits after the ranked rows. An address typed with a
// scheme, an IP, localhost, a .local name or a port always leads, even over a same-titled page;
// a default port typed out (example.com:443) is dropped by the URL parser and reads as weak.
function isStrongAddress(text: string, url: string): boolean {
  if (EXPLICIT_SCHEME.test(text)) return true;
  const parsed = new URL(url);
  return parsed.protocol !== "https:" || parsed.port !== "";
}

const titled = (rows: readonly PaletteResult[], text: string) => {
  const wanted = text.toLowerCase();
  return rows.some((row) => (row.kind === "page" || row.kind === "command") && row.title.trim().toLowerCase() === wanted);
};

export interface AddressContext {
  /** False while the page list is still loading: a page titled like the text may yet arrive. */
  pagesSettled: boolean;
  commands: readonly { id: string; aliases?: readonly string[] }[];
}

// An alias may contain dots (launcherPrefs WORD), so "notes.md" can be a command's alias; the
// alias invocation row is then first and keeps Enter.
const aliasLeads = (rows: readonly PaletteResult[], text: string, commands: AddressContext["commands"]) => {
  const first = rows[0];
  if (first?.kind !== "command") return false;
  const wanted = text.toLowerCase();
  return commands.some((command) => command.id === first.id && (command.aliases ?? []).some((alias) => alias.toLowerCase() === wanted));
};

/** `rows` with the address row first or last, or unchanged when `term` is not an address. */
export function withAddressRow(term: string, rows: PaletteResult[], open: (url: string) => void, context: AddressContext): PaletteResult[] {
  const text = term.trim();
  const url = normalizeBrowserUrl(text);
  if (!url) return rows;
  const address: PaletteResult = { id: "web:address", title: `Open ${url}`, subtitle: "In a web tab", kind: "fallback", run: () => open(url) };
  const weakLeads = context.pagesSettled && !titled(rows, text) && !aliasLeads(rows, text, context.commands);
  return isStrongAddress(text, url) || weakLeads ? [address, ...rows] : [...rows, address];
}
