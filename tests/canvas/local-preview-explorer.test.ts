/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   local-preview-explorer.test.ts                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// The Explorer opens a file by asking main (groot ADR 0113 BF4): main answers a token URL for what the web
// tab renders, or "file" with a reason. The frame never decides by extension, says every reason, and passes
// the page only the URL and the file's base name.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";

import { desktopMenuItems, type MenuRoot } from "@/editor-client/desktopMenu";
import { menuRunners } from "@/editor-client/DesktopRowMenu";
import { askOpen, openerOf, type PreviewPlacement } from "@/editor-client/filePreview";
import { openLine } from "@/editor-client/diskRefusals";
import { keyForFile } from "@/editor-client/fileKeys";
import { EDITOR_OPEN_PREVIEW } from "@/features/machines/model/editorFrameProtocol";
import { wireError } from "@/features/ide/vfs/nodeFsClient";

const LOCAL: MenuRoot = { kind: "local", readOnly: false };
const MACHINE: MenuRoot = { kind: "machine", readOnly: false };
const URL_OK = "asap-preview://pabcdefghijklm234567nopqrst/site/index.html";
const previewIds = (name: string, root: MenuRoot, file = true) =>
  desktopMenuItems({ row: true, file, name, held: null, edits: true, root }).map((item) => item.id).filter((id) => id.startsWith("preview"));
const answering = (answer: unknown) => ({ request: async () => answer });
const sessionOf = (answer: unknown, told: unknown[]) => ({ client: answering(answer), link: { tell: (message: unknown) => told.push(message) } });

test("Preview shows on a browser type in either kind of folder, whatever the case of the name; main decides", () => {
  for (const name of ["a.pdf", "UPPER.PDF", "index.HTML", "a.htm", "pic.png", "x.JPeG", "logo.svg"]) {
    assert.deepEqual(previewIds(name, LOCAL), ["preview", "previewFull"], name);
    assert.deepEqual(previewIds(name, MACHINE), ["preview", "previewFull"], name);
  }
  for (const name of ["notes.md", "a.html.txt", "pdf"]) assert.deepEqual(previewIds(name, LOCAL), [], name);
  assert.deepEqual(previewIds("site.html", LOCAL, false), []);
});

test("the preview items are held by nothing: a preview writes nothing", () => {
  const items = desktopMenuItems({ row: true, file: true, name: "a.pdf", held: "arm", edits: false, root: LOCAL });
  assert.deepEqual(items.filter((item) => item.id.startsWith("preview")).map((item) => item.held ?? null), [null, null]);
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

test("askOpen names root and rel only, and takes a browser answer only with a token URL", async () => {
  const asked: unknown[] = [];
  const client = { request: async (op: string, fields: Record<string, unknown>) => { asked.push([op, fields]); return { ok: true, viewer: "browser", url: URL_OK }; } };
  assert.deepEqual(await askOpen(client, { root: "r1", rel: "X.PDF" }), { url: URL_OK });
  assert.deepEqual(asked, [["open", { root: "r1", rel: "X.PDF" }]]);
  const offGrammar = await askOpen(answering({ ok: true, viewer: "browser", url: "https://example.com/" }), { root: "r1", rel: "a.html" });
  assert.deepEqual(offGrammar, { line: "ASAP did not answer, so nothing was done. Try again." });
});

test("a file answer carries main's reason as a sentence, and no reason as nothing to say", async () => {
  assert.deepEqual(await askOpen(answering({ ok: true, viewer: "file", why: null }), { root: "r1", rel: "a.txt" }), { line: null });
  assert.deepEqual(await askOpen(answering({ ok: true, viewer: "file", why: "media" }), { root: "r1", rel: "a.mp4" }), { line: openLine("media"), why: "media" });
  const reasons = ["mismatch", "machine-html", "no-web-tab", "too-large", "too-slow", "busy", "not-previewable"];
  const lines = new Set<string>();
  for (const why of reasons) {
    const answer = await askOpen(answering({ ok: true, viewer: "file", why }), { root: "r1", rel: "a.pdf" });
    assert.ok("line" in answer && typeof answer.line === "string", why);
    if ("line" in answer && answer.line) lines.add(answer.line);
  }
  assert.equal(lines.size, reasons.length);
  assert.equal(openLine("a-reason-from-a-newer-main").length > 0, true);
});

test("a thrown refusal is worded, and a dead link says ASAP did not answer", async () => {
  const gone = await askOpen({ request: async () => { throw wireError("NotFound"); } }, { root: "r1", rel: "a.pdf" });
  assert.deepEqual(gone, { line: "This file is no longer there." });
  for (const code of ["Interrupted", "PermissionDenied"]) {
    const answer = await askOpen({ request: async () => { throw wireError(code); } }, { root: "r1", rel: "a.pdf" });
    assert.deepEqual(answer, { line: openLine(code) }, code);
  }
  const silent = await askOpen({ request: async () => { throw new Error("socket closed"); } }, { root: "r1", rel: "a.pdf" });
  assert.deepEqual(silent, { line: "ASAP did not answer, so nothing was done. Try again." });
});

test("a link out of the folder says so and opens no tab; a private file still opens its tab (#264)", async () => {
  const refusing = (why: string) => ({ client: { request: async () => { throw wireError("PermissionDenied", why); } }, link: { tell: () => undefined } });
  const lines: string[] = [];
  let tabs = 0;
  await openerOf(refusing("link-outside"), "r1", (line) => lines.push(line))("out.txt", "here", () => { tabs += 1; });
  assert.deepEqual([lines, tabs], [["This link points outside the folder, so ASAP does not follow it."], 0]);
  await openerOf(refusing("private"), "r1", (line) => lines.push(line))(".asap/x.pdf", "here", () => { tabs += 1; });
  assert.equal(tabs, 1);
});

test("a browser answer reaches the page as the url, the base name, the placement and the file's opaque key", async () => {
  const told: unknown[] = [];
  const lines: string[] = [];
  let asFile = false;
  await openerOf(sessionOf({ ok: true, viewer: "browser", url: URL_OK }, told), "r1", (line) => lines.push(line))("site/index.html", "beside", () => { asFile = true; });
  const file = keyForFile({ root: "r1", rel: "site/index.html" });
  assert.deepEqual(told, [{ type: EDITOR_OPEN_PREVIEW, url: URL_OK, title: "index.html", placement: "beside", file }]);
  assert.deepEqual([lines, asFile], [[], false]);
});

test("a plain file opens its file tab and says nothing", async () => {
  const told: unknown[] = [];
  const lines: string[] = [];
  let asFile = false;
  await openerOf(sessionOf({ ok: true, viewer: "file", why: null }, told), "r1", (line) => lines.push(line))("a.txt", "here", () => { asFile = true; });
  assert.deepEqual([told, lines, asFile], [[], [], true]);
});

// The file tab's notice says why (BF44), so the Explorer does not say it a second time.
test("a browser type main could not show opens its file tab with the reason: never silent hex (BF9)", async () => {
  const told: unknown[] = [];
  const lines: string[] = [];
  const whys: unknown[] = [];
  await openerOf(sessionOf({ ok: true, viewer: "file", why: "too-large" }, told), "m1", (line) => lines.push(line))("book.pdf", "here", (why) => whys.push(why));
  assert.deepEqual(told, []);
  assert.deepEqual(lines, []);
  assert.deepEqual(whys, ["too-large"]);
});

test("the menu's Preview on a file with no preview says so instead of doing nothing", async () => {
  const lines: string[] = [];
  await openerOf(sessionOf({ ok: true, viewer: "file", why: null }, []), "r1", (line) => lines.push(line))("notes.md", "beside");
  assert.deepEqual(lines, [openLine("not-previewable")]);
});
