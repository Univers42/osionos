/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   hexRows.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The hex view's rows, apart from React so the windowing and formatting are tested without a DOM.
// A row is 16 bytes, as in VS Code's hex editor and xxd, or 8 in a pane too narrow for 16: halving
// the row keeps the text column in view, where a horizontal scrollbar would hide it under a tall grid.
const WIDE_ROW = 16;
const COMPACT_ROW = 8;
// Caveat: estimated from a 12 px monospace advance of ~7.2 px (a 16-byte row ~560 px, an 8-byte row
// ~340 px); a wider fallback font clips the text column, which the grid's overflow then scrolls to.
export const COMPACT_BELOW = 576;

// 0 is "not measured yet" (and a server render): the wide row, as before the grid had a width.
export const bytesPerRowFor = (width: number) => (width > 0 && width < COMPACT_BELOW ? COMPACT_ROW : WIDE_ROW);

export type HexRow = { offset: string; left: string[]; right: string[]; ascii: string };

export const rowCount = (size: number, perRow: number) => Math.ceil(size / perRow);

export const formatOffset = (offset: number) => offset.toString(16).toUpperCase().padStart(8, "0");

export const hexByte = (byte: number) => byte.toString(16).toUpperCase().padStart(2, "0");

export const asciiOf = (byte: number) => (byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : ".");

export function hexRow(bytes: Uint8Array, row: number, perRow: number): HexRow {
  const start = row * perRow;
  const slice = Array.from(bytes.subarray(start, start + perRow));
  const hex = slice.map(hexByte);
  return { offset: formatOffset(start), left: hex.slice(0, perRow / 2), right: hex.slice(perRow / 2), ascii: slice.map(asciiOf).join("") };
}

export type Window = { scrollTop: number; viewport: number; rowHeight: number; total: number; overscan: number };

// Caveat: rows sit on one scroll height of total × rowHeight; an 8 MiB file at 20 px is 10.5 M px wide
// and 21 M px compact, under Chromium's ~33.5 M px element limit but over Firefox's ~17.9 M px, where
// the last compact rows of a file near the cap are unreachable; a larger cap needs scaled scrolling.
export function visibleRows({ scrollTop, viewport, rowHeight, total, overscan }: Window): { first: number; last: number } {
  if (total === 0) return { first: 0, last: -1 };
  const top = Math.floor(Math.max(0, scrollTop) / rowHeight);
  const bottom = Math.floor((Math.max(0, scrollTop) + viewport) / rowHeight);
  return { first: Math.min(Math.max(0, top - overscan), total - 1), last: Math.min(total - 1, bottom + overscan) };
}

const HEX_PREFIXED = /^0x([0-9a-f]+)$/i;
const DECIMAL = /^[0-9]+$/;
const BARE_HEX = /^[0-9a-f]+$/i;

export function parseOffset(input: string, size: number): number | null {
  const typed = input.trim();
  const prefixed = HEX_PREFIXED.exec(typed);
  let value: number | null = null;
  if (prefixed) value = parseInt(prefixed[1], 16);
  else if (DECIMAL.test(typed)) value = parseInt(typed, 10);
  else if (BARE_HEX.test(typed)) value = parseInt(typed, 16);
  return value !== null && value < size ? value : null;
}

export function describeByte(bytes: Uint8Array, offset: number): string {
  const byte = bytes[offset];
  if (byte === undefined) return "";
  return `Offset 0x${formatOffset(offset)} (${offset}) · ${byte} · 0x${hexByte(byte)} · 0b${byte.toString(2).padStart(8, "0")}`;
}

export function hexOfRange(bytes: Uint8Array, anchor: number, focus: number): string {
  const start = Math.min(anchor, focus);
  return Array.from(bytes.subarray(start, Math.max(anchor, focus) + 1), hexByte).join(" ");
}

export type RowStep = { row: number; pageRows: number };

export function nextSelection(key: string, at: number, size: number, { row, pageRows }: RowStep): number | null {
  const page = pageRows * row;
  const steps: Record<string, number> = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ArrowDown: row,
    ArrowUp: -row,
    PageDown: page,
    PageUp: -page,
    Home: -Infinity,
    End: Infinity,
  };
  const step = steps[key];
  if (step === undefined) return null;
  return Math.min(size - 1, Math.max(0, at + step));
}
