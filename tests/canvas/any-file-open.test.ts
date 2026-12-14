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
  assert.match(html, /title="Detected: binary \(by name\)"[^>]*><span class="sr-only">Detected: <\/span>binary \(by name\)</);
  assert.match(html, /role="status"[^>]*>Read-only<span class="sr-only">: hex<\/span></);
  assert.match(html, />Open as text</);
  assert.match(html, /<label for="([^"]+)"[^>]*>Reopen with encoding<\/label><select id="\1"/);
  for (const { label } of ENCODINGS) assert.ok(html.includes(`>${label}</option>`), label);
  assert.match(html, /<option value="hex" selected="">Hex<\/option>/);
});

// At a 470 px pane the bar wrapped onto two lines and clipped (0.6.42). Node renders no layout, so this
// pins the classes that keep it one line.
test("the status bar is one line: nothing wraps, the path and detection give way first, the picker label hides when narrow", () => {
  const html = renderToStaticMarkup(React.createElement(BytesView, {
    bytes: LATIN1, detected: { kind: "text", encoding: "utf-16le", why: "bom", editable: false }, rel: "a/b.txt", fileKey: "k", uri: "disk://r1/a/b.txt", startInHex: true,
  }));
  const bar = /<div class="(@container [^"]*)"><span[^>]*title="a\/b.txt"/.exec(html)?.[1] ?? "";
  for (const name of ["whitespace-nowrap", "overflow-hidden"]) assert.ok(bar.split(" ").includes(name), `${name} in ${bar}`);
  assert.match(html, /<span class="min-w-0 truncate" title="Detected: UTF-16 LE \(BOM\)"><span class="sr-only">Detected: <\/span>UTF-16 LE \(BOM\)<\/span>/);
  assert.match(html, /<span role="status" class="shrink-0 [^"]*border[^"]*">Read-only</);
  assert.match(html, /<button type="button" class="[^"]*shrink-0[^"]*">Open as text</);
  assert.match(html, /<label for="[^"]+" class="shrink-0 @max-xl:sr-only">Reopen with encoding</);
  assert.match(html, /<select id="[^"]+" class="min-w-0 /);
});
