// A file main would not show in a web tab opens as a notice naming why, never as hex (groot ADR 0113
// BF44): the Explorer click carries main's reason to the file tab, which offers "Open in editor" and
// "Download a copy" (BF45). Hex appears only after the owner picks the editor.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { clickOpenerOf, openerOf } from "@/editor-client/filePreview";
import { openLine } from "@/editor-client/diskRefusals";
import { keyForFile } from "@/editor-client/fileKeys";
import { RefusedNotice, downloadLine } from "@/editor-client/RefusedNotice";
import { EDITOR_OPEN, EDITOR_OPEN_TAB, readAppToEditor, readEditorToApp } from "@/features/machines/model/editorFrameProtocol";
import { takeFileWhy } from "@/features/machines/model/machineFileTab";
import { onMessageFrom } from "@/features/machines/ui/DesktopFoldersSection";
import { wireError } from "@/features/ide/vfs/nodeFsClient";

const KEY = "abcdefghij0123456789";
const answering = (answer: unknown) => ({ request: async () => answer });
const sessionOf = (answer: unknown, told: unknown[]) => ({ client: answering(answer), link: { tell: (message: unknown) => told.push(message) } });

test("the opener hands main's reason to the file tab, and no reason when there is none", async () => {
  const whys: unknown[] = [];
  await openerOf(sessionOf({ ok: true, viewer: "file", why: "media" }, []), "r1", () => undefined)("clip.mp4", "here", (why) => whys.push(why));
  await openerOf(sessionOf({ ok: true, viewer: "file", why: null }, []), "r1", () => undefined)("a.txt", "here", (why) => whys.push(why));
  assert.deepEqual(whys, ["media", undefined]);
});

test("an Explorer click on a refused type opens its file tab with the reason, and says nothing twice", async () => {
  for (const why of ["machine-html", "too-large", "busy", "too-slow", "mismatch", "no-web-tab", "media"]) {
    const told: unknown[] = [];
    const lines: string[] = [];
    const session = sessionOf({ ok: true, viewer: "file", why }, told);
    await clickOpenerOf(session, "m1", (line) => lines.push(line))("site/clip.bin");
    assert.deepEqual(told, [{ type: EDITOR_OPEN_TAB, key: keyForFile({ root: "m1", rel: "site/clip.bin" }), title: "clip.bin", why }], why);
    assert.deepEqual(lines, [], why);
  }
  const told: unknown[] = [];
  await clickOpenerOf(sessionOf({ ok: true, viewer: "file", why: null }, told), "r1", () => undefined)("a.txt");
  assert.deepEqual(told, [{ type: EDITOR_OPEN_TAB, key: keyForFile({ root: "r1", rel: "a.txt" }), title: "a.txt" }]);
});

test("the frame protocol carries a reason slug on open-tab and open, and refuses anything else", () => {
  assert.deepEqual(readEditorToApp({ type: EDITOR_OPEN_TAB, key: KEY, title: "a.mp4", why: "media" }), { type: EDITOR_OPEN_TAB, key: KEY, title: "a.mp4", why: "media" });
  assert.deepEqual(readAppToEditor({ type: EDITOR_OPEN, key: KEY, why: "too-large" }), { type: EDITOR_OPEN, key: KEY, why: "too-large" });
  assert.deepEqual(readAppToEditor({ type: EDITOR_OPEN, key: KEY }), { type: EDITOR_OPEN, key: KEY });
  for (const why of ["<b>", "", 7, "x".repeat(40), "Media"]) {
    assert.equal(readEditorToApp({ type: EDITOR_OPEN_TAB, key: KEY, title: "a", why }), null, String(why));
    assert.equal(readAppToEditor({ type: EDITOR_OPEN, key: KEY, why }), null, String(why));
  }
});

test("the app keeps a tab's reason until its pane takes it, once", () => {
  onMessageFrom("m-1")({ type: EDITOR_OPEN_TAB, key: KEY, title: "clip.mp4", why: "media" });
  assert.equal(takeFileWhy(KEY), "media");
  assert.equal(takeFileWhy(KEY), null);
  onMessageFrom(undefined)({ type: EDITOR_OPEN_TAB, key: KEY, title: "a.txt" });
  assert.equal(takeFileWhy(KEY), null);
});

test("the notice names the reason and offers the editor and a copy, with no hex", () => {
  const html = renderToStaticMarkup(React.createElement(RefusedNotice, { why: "media", name: "clip.mp4", line: null, onEditor: () => undefined, onDownload: () => undefined }));
  assert.ok(html.includes(openLine("media")));
  assert.match(html, />Open in editor</);
  assert.match(html, />Download a copy</);
  assert.equal(/hex/i.test(html), false);
});

test("a copy names root and rel only, says it was saved, says nothing on a cancelled dialog, and words a refusal", async () => {
  const asked: unknown[] = [];
  const saved = { request: async (op: string, fields: Record<string, unknown>) => { asked.push([op, fields]); return { ok: true, saved: true }; } };
  assert.equal(await downloadLine(saved, { root: "m1", rel: "d/clip.mp4" }), "Saved a copy of clip.mp4.");
  assert.deepEqual(asked, [["downloadCopy", { root: "m1", rel: "d/clip.mp4" }]]);
  assert.equal(await downloadLine(answering({ ok: true, saved: false }), { root: "m1", rel: "a" }), null);
  const refused = (code: string, detail?: string) => ({ request: async () => { throw wireError(code, detail); } });
  const busy = await downloadLine(refused("Interrupted", "busy"), { root: "m1", rel: "a" });
  const stopped = await downloadLine(refused("Interrupted"), { root: "m1", rel: "a" });
  const own = await downloadLine(refused("PermissionDenied", "private"), { root: "m1", rel: "a" });
  assert.equal(new Set([busy, stopped, own]).size, 3);
  for (const line of [busy, stopped, own]) assert.equal(typeof line === "string" && line.length > 0, true);
  assert.equal(await downloadLine({ request: async () => { throw new Error("socket closed"); } }, { root: "m1", rel: "a" }), "ASAP did not answer, so nothing was done. Try again.");
  assert.equal(await downloadLine(answering({ ok: true }), { root: "m1", rel: "a" }), "ASAP did not answer, so nothing was done. Try again.");
});
