/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   any-file-open.test.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Any file opens (any-file): UTF-8 still loads as editable text exactly as before, anything else
// keeps its bytes and what was detected, and the read-only view says how it was read and offers
// every encoding to reopen it with.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { BytesView } from "@/editor-client/BytesView";
import { readFile } from "@/editor-client/fileLoad";
import type { DiskProvider } from "@/features/ide/vfs/diskProvider";
import { ENCODINGS } from "@/features/ide/vfs/textEncodings";

const providerOf = (bytes: Uint8Array) => ({ read: async () => bytes }) as unknown as DiskProvider;
const fileOf = (rel: string) => ({ root: "r1", rel });
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const LATIN1 = Uint8Array.from([0x63, 0x61, 0x66, 0xe9, 0x0a]);

test("UTF-8 still loads as editable text with its hash; other files keep their bytes", async () => {
  const utf8 = await readFile(providerOf(new TextEncoder().encode("café\n")), fileOf("a.txt"));
  assert.ok(!("bytes" in utf8));
  assert.equal(utf8.text, "café\n");
  assert.match(utf8.hash, /^[0-9a-f]{64}$/);

  const legacy = await readFile(providerOf(LATIN1), fileOf("b.txt"));
  assert.ok("bytes" in legacy);
  assert.deepEqual(legacy.detected, { kind: "text", encoding: "windows-1252", why: "legacy", editable: false });

  const png = await readFile(providerOf(PNG), fileOf("c.png"));
  assert.ok("bytes" in png);
  assert.deepEqual(png.detected, { kind: "binary", why: "extension" });
  assert.equal(png.bytes, PNG);
});

test("a binary file opens in hex, read-only, with its detection and the encoding picker", () => {
  const html = renderToStaticMarkup(React.createElement(BytesView, {
    bytes: PNG, detected: { kind: "binary", why: "extension" }, rel: "img/c.png", fileKey: "k", uri: "disk://r1/img/c.png",
  }));
  assert.match(html, /role="grid" aria-label="Bytes of c.png, read-only"/);
  assert.match(html, /Detected: binary \(by name\)/);
  assert.match(html, /role="status">Read-only: hex</);
  assert.match(html, />Open as text</);
  assert.match(html, /<label for="([^"]+)">Reopen with encoding<\/label><select id="\1"/);
  for (const { label } of ENCODINGS) assert.ok(html.includes(`>${label}</option>`), label);
  assert.match(html, /<option value="hex" selected="">Hex<\/option>/);
});
