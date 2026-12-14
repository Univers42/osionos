/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   detect-content.test.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The Explorer opens any file (any-file): what its first bytes and its name say it is, and how
// text in an encoding other than UTF-8 is read, UTF-32 by hand since TextDecoder has none.
import assert from "node:assert/strict";
import test from "node:test";

import { CONTROL_RATIO, detectContent, detectedValue } from "../../src/features/ide/vfs/detectContent.ts";
import { ENCODINGS, decodeAs, decodeUtf32 } from "../../src/features/ide/vfs/textEncodings.ts";

const ascii = (text: string) => Uint8Array.from(text, (ch) => ch.charCodeAt(0));
const utf8 = (text: string) => new TextEncoder().encode(text);
const utf16 = (text: string, little: boolean) => {
  const out = new Uint8Array(text.length * 2);
  for (let i = 0; i < text.length; i += 1) {
    const unit = text.charCodeAt(i);
    out[i * 2 + (little ? 0 : 1)] = unit & 0xff;
    out[i * 2 + (little ? 1 : 0)] = unit >> 8;
  }
  return out;
};
const join = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
};
// A fixed linear congruential stream, so "random bytes" are the same on every run.
const noise = (length: number) => {
  const out = new Uint8Array(length);
  let seed = 42;
  for (let i = 0; i < length; i += 1) { seed = (seed * 1103515245 + 12345) >>> 0; out[i] = seed >>> 24; }
  return out;
};
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);
// 20 % SOH and a stray 0xFF, so it is neither UTF-8 nor plausibly legacy text.
const CONTROLS = Uint8Array.from({ length: 100 }, (_, i) => (i % 5 === 0 ? 0x01 : i === 3 ? 0xff : 0x41));
const SJIS = Uint8Array.from([0x93, 0xfa, 0x96, 0x7b, 0x8c, 0xea]);

const TABLE: { name: string; file: string; bytes: Uint8Array; expect: ReturnType<typeof detectContent> }[] = [
  { name: "empty file", file: "a.txt", bytes: new Uint8Array(), expect: { kind: "text", encoding: "utf-8", why: "utf-8", editable: true } },
  { name: "plain UTF-8", file: "a.c", bytes: utf8("int main(void) { return 0; } // é"), expect: { kind: "text", encoding: "utf-8", why: "utf-8", editable: true } },
  { name: "UTF-8 BOM", file: "a.txt", bytes: join(Uint8Array.from([0xef, 0xbb, 0xbf]), utf8("hi")), expect: { kind: "text", encoding: "utf-8", why: "bom", editable: true } },
  { name: "UTF-16 LE BOM", file: "a.txt", bytes: join(Uint8Array.from([0xff, 0xfe]), utf16("hi", true)), expect: { kind: "text", encoding: "utf-16le", why: "bom", editable: false } },
  { name: "UTF-16 BE BOM", file: "a.txt", bytes: join(Uint8Array.from([0xfe, 0xff]), utf16("hi", false)), expect: { kind: "text", encoding: "utf-16be", why: "bom", editable: false } },
  { name: "UTF-32 LE BOM", file: "a.txt", bytes: Uint8Array.from([0xff, 0xfe, 0, 0, 0x68, 0, 0, 0]), expect: { kind: "text", encoding: "utf-32le", why: "bom", editable: false } },
  { name: "UTF-32 BE BOM", file: "a.txt", bytes: Uint8Array.from([0, 0, 0xfe, 0xff, 0, 0, 0, 0x68]), expect: { kind: "text", encoding: "utf-32be", why: "bom", editable: false } },
  { name: "UTF-16 LE, no BOM", file: "notes", bytes: utf16("Hello, world. A plain line.\n", true), expect: { kind: "text", encoding: "utf-16le", why: "pattern", editable: false } },
  { name: "UTF-16 BE, no BOM", file: "notes", bytes: utf16("Hello, world. A plain line.\n", false), expect: { kind: "text", encoding: "utf-16be", why: "pattern", editable: false } },
  { name: "Latin-1 0xE9", file: "a.txt", bytes: ascii("café au lait"), expect: { kind: "text", encoding: "windows-1252", why: "legacy", editable: false } },
  { name: "Shift_JIS", file: "jp", bytes: SJIS, expect: { kind: "text", encoding: "windows-1252", why: "legacy", editable: false } },
  { name: "random bytes", file: "blob", bytes: noise(4096), expect: { kind: "binary", why: "nul" } },
  { name: "PNG header", file: "x", bytes: PNG, expect: { kind: "binary", why: "nul" } },
  { name: ".png by name, even if UTF-8", file: "x.png", bytes: utf8("abc"), expect: { kind: "binary", why: "extension" } },
  { name: "only NULs", file: "zeros", bytes: new Uint8Array(64), expect: { kind: "binary", why: "nul" } },
  { name: "controls, no NUL, not UTF-8", file: "ctl", bytes: CONTROLS, expect: { kind: "binary", why: "control" } },
  { name: "controls in a known text file", file: "ctl.log", bytes: CONTROLS, expect: { kind: "text", encoding: "windows-1252", why: "legacy", editable: false } },
  { name: "controls in valid UTF-8 stay editable, as before", file: "ctl", bytes: Uint8Array.from({ length: 100 }, (_, i) => (i % 5 === 0 ? 0x01 : 0x41)), expect: { kind: "text", encoding: "utf-8", why: "utf-8", editable: true } },
  { name: "UTF-8 with one invalid byte after 8 KiB", file: "big.txt", bytes: join(utf8("a".repeat(9000)), Uint8Array.from([0xff]), utf8("tail")), expect: { kind: "text", encoding: "windows-1252", why: "legacy", editable: false } },
  { name: "valid UTF-8 with a NUL", file: "nul", bytes: utf8("ab\u0000cd and more ascii text here"), expect: { kind: "binary", why: "nul" } },
];

for (const row of TABLE) {
  test(`detects ${row.name}`, () => assert.deepEqual(detectContent(row.bytes, row.file), row.expect));
}

test("the control-byte threshold is a stated constant", () => assert.equal(CONTROL_RATIO, 0.05));

test("the status line names what was detected and why, as a value: the bar's tooltip says Detected", () => {
  assert.equal(detectedValue({ kind: "text", encoding: "utf-16le", why: "bom", editable: false }), "UTF-16 LE (BOM)");
  assert.equal(detectedValue({ kind: "binary", why: "nul" }), "binary");
  assert.equal(detectedValue({ kind: "binary", why: "extension" }), "binary (by name)");
  assert.equal(detectedValue({ kind: "text", encoding: "windows-1252", why: "legacy", editable: false }), "Windows-1252 (not UTF-8)");
});

test("decodes each listed encoding by its label, the legacy ones by TextDecoder", () => {
  assert.equal(decodeAs(ascii("café"), "windows-1252"), "café");
  assert.equal(decodeAs(SJIS, "shift_jis"), "日本語");
  assert.equal(decodeAs(join(Uint8Array.from([0xff, 0xfe]), utf16("hi", true)), "utf-16le"), "hi", "the BOM is not text");
  assert.equal(decodeAs(utf16("hi", false), "utf-16be"), "hi");
  assert.equal(decodeAs(Uint8Array.from([0xff]), "utf-8"), "�", "a bad byte reads as a replacement, never a throw");
  for (const { id } of ENCODINGS) assert.equal(typeof decodeAs(PNG, id), "string", id);
  assert.equal(ENCODINGS.length, 15);
});

test("UTF-32 decodes by hand: BOM dropped, astral planes kept, bad units replaced", () => {
  assert.equal(decodeUtf32(Uint8Array.from([0xff, 0xfe, 0, 0, 0x68, 0, 0, 0, 0x00, 0xf6, 0x01, 0x00]), true), "h\u{1f600}");
  assert.equal(decodeUtf32(Uint8Array.from([0, 0, 0xfe, 0xff, 0, 0, 0, 0x68]), false), "h");
  assert.equal(decodeUtf32(Uint8Array.from([0, 0xd8, 0, 0]), true), "�", "a surrogate is not a code point");
  assert.equal(decodeUtf32(Uint8Array.from([0, 0, 0x11, 0]), true), "�", "past U+10FFFF");
  assert.equal(decodeUtf32(Uint8Array.from([0x41, 0, 0, 0, 0x42]), true), "A�", "a trailing partial unit");
  assert.equal(decodeUtf32(new Uint8Array(), true), "");
  const many = new Uint8Array(4 * 200_000).fill(0);
  for (let i = 0; i < many.length; i += 4) many[i] = 0x41;
  assert.equal(decodeUtf32(many, true).length, 200_000, "large input does not overflow the call stack");
});
