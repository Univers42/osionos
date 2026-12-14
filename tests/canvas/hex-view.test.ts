/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   hex-view.test.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A binary file opens in the hex view (any-file): a labelled, focusable, read-only grid whose DOM
// holds only the rows in view, with the first byte selected and described in its status line.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { HexView } from "@/editor-client/HexView";
import { detectContent } from "@/features/ide/vfs/detectContent";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);

test("a PNG is detected binary and opens as a labelled, keyboard-focusable hex grid", () => {
  assert.deepEqual(detectContent(PNG, "logo.png"), { kind: "binary", why: "extension" });
  const html = renderToStaticMarkup(React.createElement(HexView, { bytes: PNG, name: "logo.png" }));
  assert.match(html, /role="grid" aria-label="Bytes of logo.png, read-only"/);
  assert.match(html, /aria-readonly="true"/);
  assert.match(html, /tabindex="0"/);
  assert.match(html, /aria-activedescendant="[^"]+-b0"/);
  assert.match(html, />00000000</, "the offset column");
  assert.match(html, />89<.*>50<.*>4E<.*>47</, "the hex bytes");
  assert.match(html, />P<\/span><span[^>]*>N<\/span><span[^>]*>G</, "the ASCII column");
  assert.match(html, /<label for="[^"]+-goto"[^>]*>Go to offset<\/label>/);
  assert.match(html, /Offset 0x00000000 \(0\) · 137 · 0x89 · 0b10001001/);
});

test("a large file renders only the rows in view", () => {
  const big = new Uint8Array(8 * 1024 * 1024);
  const html = renderToStaticMarkup(React.createElement(HexView, { bytes: big, name: "disk.img" }));
  const rows = html.match(/role="row"/g)?.length ?? 0;
  assert.equal(rows, 29, "480 px of 20 px rows plus 4 overscan, of 524 288");
  assert.match(html, /aria-rowcount="524288"/);
});

test("the hex status bar stays one line: its label hides when narrow, the byte readout gives way", () => {
  const html = renderToStaticMarkup(React.createElement(HexView, { bytes: PNG, name: "logo.png" }));
  const bar = /<div class="(@container [^"]*)"><form/.exec(html)?.[1].split(" ") ?? [];
  assert.ok(bar.includes("whitespace-nowrap") && bar.includes("overflow-hidden"), bar.join(" "));
  assert.match(html, /<label for="[^"]+-goto" class="[^"]*@max-md:sr-only[^"]*">Go to offset</);
  assert.match(html, /<button type="button" class="[^"]*shrink-0[^"]*"[^>]*>Copy hex</);
  assert.match(html, /role="status" class="min-w-0 flex-1 truncate"/);
});

test("the grid's columns and rows follow the bytes a row it shows", () => {
  const html = renderToStaticMarkup(React.createElement(HexView, { bytes: PNG, name: "logo.png", initialWidth: 470 }));
  assert.match(html, /aria-rowcount="2" aria-colcount="10"/);
  assert.match(html, /aria-label="Text of row 00000008"><span[^>]*>\.<\/span><span[^>]*>\.<\/span><span[^>]*>\.<\/span><span[^>]*>\.<\/span><span[^>]*>I</);
  assert.equal(html.match(/role="row"/g)?.length, 2);
});
