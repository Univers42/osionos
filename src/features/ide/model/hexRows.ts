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
// A row is 16 bytes, as in VS Code's hex editor and xxd.
export const BYTES_PER_ROW = 16;
const HALF_ROW = BYTES_PER_ROW / 2;

export type HexRow = { offset: string; left: string[]; right: string[]; ascii: string };

export const rowCount = (size: number) => Math.ceil(size / BYTES_PER_ROW);

export const formatOffset = (offset: number) => offset.toString(16).toUpperCase().padStart(8, "0");

export const hexByte = (byte: number) => byte.toString(16).toUpperCase().padStart(2, "0");

export const asciiOf = (byte: number) => (byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : ".");

export function hexRow(bytes: Uint8Array, row: number): HexRow {
  const start = row * BYTES_PER_ROW;
  const slice = Array.from(bytes.subarray(start, start + BYTES_PER_ROW));
  const hex = slice.map(hexByte);
  return { offset: formatOffset(start), left: hex.slice(0, HALF_ROW), right: hex.slice(HALF_ROW), ascii: slice.map(asciiOf).join("") };
}

export type Window = { scrollTop: number; viewport: number; rowHeight: number; total: number; overscan: number };

// Caveat: rows sit on one scroll height of total × rowHeight; an 8 MiB file at 20 px is 10.5 M px,
// under Firefox's ~17.9 M px element limit, but a larger cap would need scaled scrolling.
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

export function nextSelection(key: string, at: number, size: number, pageRows: number): number | null {
  const page = pageRows * BYTES_PER_ROW;
  const steps: Record<string, number> = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ArrowDown: BYTES_PER_ROW,
    ArrowUp: -BYTES_PER_ROW,
    PageDown: page,
    PageUp: -page,
    Home: -Infinity,
    End: Infinity,
  };
  const step = steps[key];
  if (step === undefined) return null;
  return Math.min(size - 1, Math.max(0, at + step));
}
