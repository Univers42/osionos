/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   local-preview-explorer.test.ts                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The Explorer's preview items and the PDF open path (ADR 0112 LP11, LP20, LP22): a local .html, .htm
// or .pdf row gets Preview and Open Preview Full Size, main answers a token URL, and the frame passes
// the page only that URL and the file's base name. A refusal keeps the binary notice and says why.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";

import { desktopMenuItems, type MenuRoot } from "@/editor-client/desktopMenu";
import { menuRunners } from "@/editor-client/DesktopRowMenu";
import { askPreview, isPreviewable, opensAsPreview, previewsOf, type PreviewPlacement } from "@/editor-client/filePreview";
import { keyForFile } from "@/editor-client/fileKeys";
import { EDITOR_OPEN_PREVIEW } from "@/features/machines/model/editorFrameProtocol";
import { wireError } from "@/features/ide/vfs/nodeFsClient";

const LOCAL: MenuRoot = { kind: "local", readOnly: false };
const MACHINE: MenuRoot = { kind: "machine", readOnly: false };
const URL_OK = "asap-preview://pabcdefghijklm234567nopqrst/site/index.html";
const previewIds = (name: string, root: MenuRoot, file = true) =>
  desktopMenuItems({ row: true, file, name, held: null, edits: true, root }).map((item) => item.id).filter((id) => id.startsWith("preview"));

test("rev 1 previews .html, .htm and .pdf only, by a case-sensitive extension as main checks it", () => {
  for (const name of ["a.html", "a.htm", "a.pdf", "x.y.html"]) assert.equal(isPreviewable(name), true, name);
  for (const name of ["a.HTML", "a.Pdf", "a.svg", "a.png", "a.html.txt", "html", "a.xhtml.bak"]) assert.equal(isPreviewable(name), false, name);
});

test("a local previewable file gets Preview and Open Preview Full Size, right after Open", () => {
  const items = desktopMenuItems({ row: true, file: true, name: "index.html", held: null, edits: true, root: LOCAL });
  assert.deepEqual(items.slice(0, 3).map((item) => [item.id, item.label]), [["open", "Open"], ["preview", "Preview"], ["previewFull", "Open Preview Full Size"]]);
});

test("the preview items are held by nothing: a preview writes nothing", () => {
  const items = desktopMenuItems({ row: true, file: true, name: "a.pdf", held: "Click first", edits: false, root: LOCAL });
  assert.deepEqual(items.filter((item) => item.id.startsWith("preview")).map((item) => item.disabled), [false, false]);
});

test("no preview items on a machine's folder, a folder row, the empty area, or another type", () => {
  assert.deepEqual(previewIds("index.html", MACHINE), []);
  assert.deepEqual(previewIds("site.html", LOCAL, false), []);
  assert.deepEqual(previewIds("notes.md", LOCAL), []);
  assert.deepEqual(previewIds("INDEX.HTML", LOCAL), []);
  assert.deepEqual(desktopMenuItems({ row: false, file: false, held: null, edits: true, root: LOCAL }).filter((item) => item.id.startsWith("preview")), []);
});

test("the menu runs Preview beside and Open Preview Full Size here", () => {
  const placed: PreviewPlacement[] = [];
  const noop = () => undefined;
  const request = { rel: "a.html", kind: "page", open: noop, collapseAll: noop, create: noop, rename: noop, remove: noop } as unknown as Parameters<typeof menuRunners>[0];
  const run = menuRunners(request, { clip: {} as never, onClipFailed: noop, onHost: noop, onAllowEdits: noop, onMakeReadOnly: noop, onPreview: (placement) => placed.push(placement) });
  run.preview();
  run.previewFull();
  assert.deepEqual(placed, ["beside", "here"]);
});

test("only a .pdf opens as a preview, and only on this computer's desktop frame (LP20)", () => {
  assert.equal(opensAsPreview({ desktop: true }, "docs/a.pdf"), true);
  assert.equal(opensAsPreview({ desktop: true }, "index.html"), false);
  assert.equal(opensAsPreview({ desktop: true, machine: "m1" }, "a.pdf"), false);
  assert.equal(opensAsPreview({}, "a.pdf"), false);
});

test("askPreview names root and rel only, and takes main's url when it passes the grammar", async () => {
  const asked: unknown[] = [];
  const client = { request: async (op: string, fields: Record<string, unknown>) => { asked.push([op, fields]); return { url: URL_OK }; } };
  assert.deepEqual(await askPreview(client, { root: "r1", rel: "site/index.html" }), { url: URL_OK });
  assert.deepEqual(asked, [["preview", { root: "r1", rel: "site/index.html" }]]);
});

test("an answer off the grammar is no preview", async () => {
  const client = { request: async () => ({ url: "https://example.com/" }) };
  assert.equal("line" in await askPreview(client, { root: "r1", rel: "a.html" }), true);
});

test("each preview refusal is its own sentence, and no answer says so", async () => {
  const lines = new Set<string>();
  for (const why of ["not-previewable", "machine-root", "no-web-tab"]) {
    const client = { request: async () => { throw wireError("Unsupported", why); } };
    const answer = await askPreview(client, { root: "r1", rel: "a.pdf" });
    assert.equal("line" in answer, true, why);
    if ("line" in answer) lines.add(answer.line);
  }
  assert.equal(lines.size, 3);
  const silent = await askPreview({ request: async () => { throw new Error("socket closed"); } }, { root: "r1", rel: "a.pdf" });
  assert.deepEqual(silent, { line: "ASAP did not answer, so nothing was done. Try again." });
});

test("a preview main grants reaches the page as the url, the base name, the placement and the file's opaque key", async () => {
  const told: unknown[] = [];
  const lines: string[] = [];
  const session = { client: { request: async () => ({ url: URL_OK }) }, link: { tell: (message: unknown) => told.push(message) } };
  let fellBack = false;
  await previewsOf(session, "r1", (line) => lines.push(line))("site/index.html", "beside", () => { fellBack = true; });
  const file = keyForFile({ root: "r1", rel: "site/index.html" });
  assert.deepEqual(told, [{ type: EDITOR_OPEN_PREVIEW, url: URL_OK, title: "index.html", placement: "beside", file }]);
  assert.deepEqual(lines, []);
  assert.equal(fellBack, false);
});

test("a refused PDF opens as before (the binary notice) and the Explorer says why", async () => {
  const told: unknown[] = [];
  const lines: string[] = [];
  const session = { client: { request: async () => { throw wireError("Unsupported", "no-web-tab"); } }, link: { tell: (message: unknown) => told.push(message) } };
  let fellBack = false;
  await previewsOf(session, "r1", (line) => lines.push(line))("a.pdf", "here", () => { fellBack = true; });
  assert.deepEqual(told, []);
  assert.equal(fellBack, true);
  assert.equal(lines.length, 1);
});
