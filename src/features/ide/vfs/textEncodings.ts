/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   textEncodings.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The encodings a file can be reopened in. TextDecoder covers all but UTF-32, which the WHATWG
// Encoding Standard dropped, so UTF-32 is decoded here by hand.
export type EncodingId =
  | "utf-8"
  | "utf-16le"
  | "utf-16be"
  | "utf-32le"
  | "utf-32be"
  | "windows-1252"
  | "iso-8859-1"
  | "iso-8859-2"
  | "iso-8859-15"
  | "shift_jis"
  | "euc-jp"
  | "gbk"
  | "big5"
  | "euc-kr"
  | "koi8-r";

// Caveat: browsers map the label iso-8859-1 to windows-1252 (WHATWG), so bytes 0x80-0x9F read as
// typographic characters (€, “), not as C1 controls; both labels decode identically.
export const ENCODINGS: readonly { id: EncodingId; label: string }[] = [
  { id: "utf-8", label: "UTF-8" },
  { id: "utf-16le", label: "UTF-16 LE" },
  { id: "utf-16be", label: "UTF-16 BE" },
  { id: "utf-32le", label: "UTF-32 LE" },
  { id: "utf-32be", label: "UTF-32 BE" },
  { id: "windows-1252", label: "Windows-1252" },
  { id: "iso-8859-1", label: "ISO-8859-1" },
  { id: "iso-8859-2", label: "ISO-8859-2" },
  { id: "iso-8859-15", label: "ISO-8859-15" },
  { id: "shift_jis", label: "Shift_JIS" },
  { id: "euc-jp", label: "EUC-JP" },
  { id: "gbk", label: "GBK" },
  { id: "big5", label: "Big5" },
  { id: "euc-kr", label: "EUC-KR" },
  { id: "koi8-r", label: "KOI8-R" },
];

export const encodingLabel = (id: EncodingId) => ENCODINGS.find((entry) => entry.id === id)?.label ?? id;

const REPLACEMENT = 0xfffd;
// String.fromCodePoint(...units) on a whole file overflows the argument limit; 8192 stays under it.
const CHUNK = 8192;

export function decodeUtf32(bytes: Uint8Array, littleEndian: boolean): string {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const whole = bytes.length - (bytes.length % 4);
  let start = 0;
  if (whole >= 4 && view.getUint32(0, littleEndian) === 0xfeff) start = 4;
  const parts: string[] = [];
  let points: number[] = [];
  for (let at = start; at < whole; at += 4) {
    const point = view.getUint32(at, littleEndian);
    const isSurrogate = point >= 0xd800 && point <= 0xdfff;
    points.push(point > 0x10ffff || isSurrogate ? REPLACEMENT : point);
    if (points.length === CHUNK) {
      parts.push(String.fromCodePoint(...points));
      points = [];
    }
  }
  if (whole < bytes.length) points.push(REPLACEMENT);
  parts.push(String.fromCodePoint(...points));
  return parts.join("");
}

export function decodeAs(bytes: Uint8Array, id: EncodingId): string {
  if (id === "utf-32le") return decodeUtf32(bytes, true);
  if (id === "utf-32be") return decodeUtf32(bytes, false);
  return new TextDecoder(id).decode(bytes);
}
