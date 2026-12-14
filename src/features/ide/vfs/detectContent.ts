/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   detectContent.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// What a file's bytes are, decided the way VS Code does: by name for formats that are never text,
// then BOM, then UTF-8, then a UTF-16 zero-byte pattern, then NUL and control bytes, and anything
// left is a single-byte legacy encoding. Anything that opens editable today still does.
import { decodeEditable } from "./diskBytes";
import { encodingLabel, type EncodingId } from "./textEncodings";

export type Detected =
  | { kind: "text"; encoding: EncodingId; why: "bom" | "utf-8" | "pattern" | "legacy"; editable: boolean }
  | { kind: "binary"; why: "extension" | "nul" | "control" };

const SAMPLE_BYTES = 8192;
// Caveat: above 5 % of C0 controls (tab, CR, LF, VT, FF and ESC excluded) a non-UTF-8 file reads
// as binary; a legacy text file that is mostly box-drawing control codes opens in hex instead, and
// "Open as text" is the escape hatch.
export const CONTROL_RATIO = 0.05;
// Caveat: a UTF-16 file without a BOM is recognised only when it is mostly Latin script (a zero in
// every high byte); CJK UTF-16 without a BOM falls through to binary or legacy, and "Reopen with
// encoding" is the escape hatch.
const UTF16_ZERO_HIGH = 0.5;
const UTF16_ZERO_LOW = 0.05;

const BINARY_NAMES = new Set(
  ("png jpg jpeg gif webp bmp ico icns tif tiff psd avif heic zip gz tgz bz2 xz 7z rar zst tar " +
    "exe dll so dylib o a obj lib class jar wasm pyc mp3 mp4 m4a wav ogg flac mov avi mkv webm " +
    "ttf otf woff woff2 eot sqlite sqlite3 db iso dmg deb rpm pdf").split(" "),
);
const TEXT_NAMES = new Set(
  ("txt md omd log csv tsv c h cc cpp hpp cs java kt go rs py rb php pl lua swift js mjs cjs ts tsx " +
    "jsx json xml html htm css scss less yml yaml toml ini cfg conf sh bash zsh sql srt vtt tex " +
    "bat cmd ps1 properties env").split(" "),
);

function extensionOf(name: string): string {
  const base = name.slice(name.lastIndexOf("/") + 1);
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
}

function startsWith(bytes: Uint8Array, prefix: readonly number[]): boolean {
  return prefix.every((byte, index) => bytes[index] === byte);
}

function bomEncoding(bytes: Uint8Array): EncodingId | null {
  if (startsWith(bytes, [0xff, 0xfe, 0, 0])) return "utf-32le";
  if (startsWith(bytes, [0, 0, 0xfe, 0xff])) return "utf-32be";
  if (startsWith(bytes, [0xef, 0xbb, 0xbf])) return "utf-8";
  if (startsWith(bytes, [0xff, 0xfe])) return "utf-16le";
  if (startsWith(bytes, [0xfe, 0xff])) return "utf-16be";
  return null;
}

function decodesStrictly(bytes: Uint8Array, encoding: "utf-16le" | "utf-16be"): boolean {
  try {
    new TextDecoder(encoding, { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

function utf16Pattern(sample: Uint8Array): "utf-16le" | "utf-16be" | null {
  if (sample.length < 4 || sample.length % 2 !== 0) return null;
  let evenZeros = 0;
  let oddZeros = 0;
  for (let at = 0; at < sample.length; at += 2) {
    if (sample[at] === 0) evenZeros += 1;
    if (sample[at + 1] === 0) oddZeros += 1;
  }
  const pairs = sample.length / 2;
  const guess = (high: number, low: number) => high / pairs >= UTF16_ZERO_HIGH && low / pairs < UTF16_ZERO_LOW;
  const encoding = guess(oddZeros, evenZeros) ? "utf-16le" : guess(evenZeros, oddZeros) ? "utf-16be" : null;
  return encoding && decodesStrictly(sample, encoding) ? encoding : null;
}

const isControl = (byte: number) => (byte < 0x20 && ![0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x1b].includes(byte)) || byte === 0x7f;

function controlRatio(sample: Uint8Array): number {
  let controls = 0;
  for (const byte of sample) if (isControl(byte)) controls += 1;
  return sample.length === 0 ? 0 : controls / sample.length;
}

const LEGACY: Detected = { kind: "text", encoding: "windows-1252", why: "legacy", editable: false };

export function detectContent(bytes: Uint8Array, name: string): Detected {
  const extension = extensionOf(name);
  if (BINARY_NAMES.has(extension)) return { kind: "binary", why: "extension" };
  const editable = decodeEditable(bytes) !== null;
  const bom = bomEncoding(bytes);
  if (bom) return { kind: "text", encoding: bom, why: "bom", editable: bom === "utf-8" && editable };
  if (editable) return { kind: "text", encoding: "utf-8", why: "utf-8", editable: true };
  const sample = bytes.subarray(0, SAMPLE_BYTES);
  const wide = utf16Pattern(sample);
  if (wide) return { kind: "text", encoding: wide, why: "pattern", editable: false };
  if (TEXT_NAMES.has(extension)) return LEGACY;
  if (sample.includes(0)) return { kind: "binary", why: "nul" };
  if (controlRatio(sample) > CONTROL_RATIO) return { kind: "binary", why: "control" };
  return LEGACY;
}

const TEXT_WHY = { bom: " (BOM)", "utf-8": "", pattern: " (no BOM)", legacy: " (not UTF-8)" } as const;

export function detectedLine(detected: Detected): string {
  if (detected.kind === "binary") return `Detected: binary${detected.why === "extension" ? " (by name)" : ""}`;
  return `Detected: ${encodingLabel(detected.encoding)}${TEXT_WHY[detected.why]}`;
}
