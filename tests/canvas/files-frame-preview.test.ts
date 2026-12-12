// The Markdown preview inside the desktop files edition's frame (ruling 2026-12-11 local folders,
// LF8): a file from this computer is untrusted, and the frame can write every granted folder, so
// its preview must be the sanitising renderer: no script, no on* handler, no javascript: link, and
// images only from data: or blob:.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { parsePreviewDocument, type ImagePolicy } from "@/features/ide/model/previewDocument";
import { MarkdownDocumentView } from "@/features/ide/ui/MarkdownDocumentView";

const clientDir = new URL("../../src/editor-client/", import.meta.url);
const clientSources = readdirSync(clientDir)
  .filter((name) => name.endsWith(".tsx"))
  .map((name) => ({ name, text: readFileSync(new URL(name, clientDir), "utf8") }));

// What the frame renders: MarkdownDocument parses in the worker with parsePreviewDocument and
// shows the result with MarkdownDocumentView, the same two steps run here in-process.
const render = (source: string, images: ImagePolicy) => renderToStaticMarkup(React.createElement(MarkdownDocumentView, {
  state: { kind: "ready", document: parsePreviewDocument(source, images) },
}));

const attributeValues = (html: string, name: string) =>
  [...html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, "gi"))].map((match) => match[1]);

const HOSTILE = [
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)> <svg onload=alert(1)></svg> <div onclick=\"alert(1)\">x</div>",
  "<iframe src=\"https://evil.example\"></iframe> <object data=\"x\"></object> <style>*{}</style>",
  '<a href="javascript:alert(1)">raw</a>',
  "[js](javascript:alert(1)) [JS](JAVASCRIPT:alert(1)) [tab](java\tscript:alert(1)) [vb](vbscript:x)",
  "![remote](https://evil.example/track.png) ![plain](http://evil.example/x.png) ![proto](//evil.example/x.png)",
  "![rel](../secret.png) ![abs](/etc/passwd) ![file](file:///etc/passwd)",
  "![js](javascript:alert(1)) ![svg](data:image/svg+xml,<svg onload=alert(1)>)",
  "[ref]: javascript:alert(1)\n\n[ref link][ref] ![ref img][ref]",
].join("\n\n");

// Caveat: a source scan, not a render of FileView (Monaco does not load in node). It misses a
// preview element built by a helper outside src/editor-client or passed its policy by variable;
// it over-reports a commented-out `images=`.
test("the frame's only preview is MarkdownDocument, with images off (LF8)", () => {
  const uses = clientSources.flatMap(({ name, text }) => [...text.matchAll(/<MarkdownDocument\b[^>]*>/g)].map((m) => `${name}: ${m[0]}`));
  assert.ok(uses.length > 0, "the frame renders a Markdown preview");
  for (const use of uses) assert.match(use, /\simages="alt"/, use);
  for (const { name, text } of clientSources) {
    assert.doesNotMatch(text, /dangerouslySetInnerHTML|images="remote"|\binnerHTML\s*=/, name);
  }
});

test("hostile Markdown renders inert under the frame's policy (LF8)", () => {
  const html = render(HOSTILE, "alt");
  assert.doesNotMatch(html, /<script|<iframe|<object|<embed|<style/i);
  assert.doesNotMatch(html, /<[^>]+\son[a-z]+=/i);
  for (const value of attributeValues(html, "href")) {
    assert.doesNotMatch(value, /^\s*(?:javascript|vbscript|data|file):/i, value);
  }
  for (const name of ["src", "srcset", "xlink:href", "poster"]) {
    for (const value of attributeValues(html, name)) assert.match(value, /^(?:data|blob):/i, `${name}=${value}`);
  }
  assert.doesNotMatch(html, /url\(/i);
  // The fixtures did render: alt text stands where each image was.
  assert.match(html, /remote/);
});
