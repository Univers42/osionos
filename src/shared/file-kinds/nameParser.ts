/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   nameParser.ts                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The one file-name primitive (FI-2, file-icons ruling 2026-12-15). Pure, no React,
 * no heavy import: ideLanguages.ts re-exports fileExtension from here, and the icon
 * resolver parses names with the same functions, so a name can never mean two things.
 *
 * Case rule (FI-3): every lookup key is lowercase. Names are lowercased before any
 * match, so `README.md` and `readme.md` are one kind. A leading dot never starts an
 * extension (`.env` has none; its whole name is the key), matching fileExtension.
 */

function lastSegment(fileName: string): string {
  const path = fileName.trim();
  return path.slice(path.lastIndexOf("/") + 1);
}

/** The last path segment, trimmed and lowercased: the name every table is keyed by. */
export function fileBaseName(fileName: string): string {
  return lastSegment(fileName).toLowerCase();
}

/** The extension of a file name, lowercased, no dot (`main.py` → `py`). Files
 *  with no dot use the whole name lowercased (`Dockerfile` → `dockerfile`). */
export function fileExtension(fileName: string): string {
  const base = lastSegment(fileName);
  const dot = base.lastIndexOf(".");
  return (dot > 0 ? base.slice(dot + 1) : base).toLowerCase();
}

/** The compound suffixes of a lowercased base name, longest first:
 *  `main.d.ts` → `["d.ts", "ts"]`, `archive.tar.gz` → `["tar.gz", "gz"]`.
 *  The resolver tries them in this order, so the most specific rule wins. */
export function compoundSuffixes(base: string): string[] {
  const suffixes: string[] = [];
  for (let dot = base.indexOf(".", 1); dot > 0 && dot < base.length - 1; dot = base.indexOf(".", dot + 1)) {
    suffixes.push(base.slice(dot + 1));
  }
  return suffixes;
}
