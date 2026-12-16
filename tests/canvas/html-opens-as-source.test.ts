// An HTML file opens as its source, as VS Code does (groot ADR 0113, amended 2026-12-15): the Explorer
// click gives the file tab without asking main for a page. The rendered page comes only from the preview
// items, which still ask main's `open` for its token URL, so the preview gains no new path.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";

import { desktopMenuItems } from "@/editor-client/desktopMenu";
import { fileActionItems } from "@/editor-client/fileEditorActions";
import { clickOpenerOf, openerOf } from "@/editor-client/filePreview";
import { keyForFile } from "@/editor-client/fileKeys";
import { EDITOR_OPEN_PREVIEW, EDITOR_OPEN_TAB } from "@/features/machines/model/editorFrameProtocol";

const URL_OK = "asap-preview://pabcdefghijklm234567nopqrst/site/index.html";

function browserSession() {
  const asked: unknown[] = [];
  const told: unknown[] = [];
  const client = { request: async (op: string, fields: Record<string, unknown>) => { asked.push([op, fields]); return { ok: true, viewer: "browser", url: URL_OK }; } };
  return { asked, told, session: { client, link: { tell: (message: unknown) => told.push(message) } } };
}

test("a click on an HTML file opens its source in the editor and never asks main for a page", async () => {
  for (const rel of ["site/index.html", "a.htm", "B.XHTML", "Page.HTML"]) {
    const { asked, told, session } = browserSession();
    await clickOpenerOf(session, "r1", () => undefined)(rel);
    assert.deepEqual(told, [{ type: EDITOR_OPEN_TAB, key: keyForFile({ root: "r1", rel }), title: rel.split("/").pop() }], rel);
    assert.deepEqual(asked, [], rel);
  }
});

test("a click on a PDF or an image still opens it rendered", async () => {
  for (const rel of ["doc.pdf", "pic.png", "logo.svg"]) {
    const { told, session } = browserSession();
    await clickOpenerOf(session, "r1", () => undefined)(rel);
    assert.deepEqual(told, [{ type: EDITOR_OPEN_PREVIEW, url: URL_OK, title: rel, placement: "here", file: keyForFile({ root: "r1", rel }) }], rel);
  }
});

test("the preview items still reach main's page for an HTML file, beside and live", async () => {
  assert.deepEqual(fileActionItems("linux", true).slice(0, 2).map((item) => item.label), ["Open Preview to the Side", "Open Live Preview"]);
  const labels = desktopMenuItems({ row: true, file: true, name: "index.html", held: null, edits: true, root: { kind: "local", readOnly: false } }).map((item) => item.label);
  assert.ok(labels.includes("Open Preview to the Side") && labels.includes("Open Live Preview"), labels.join());
  const { asked, told, session } = browserSession();
  await openerOf(session, "r1", () => undefined)("site/index.html", "beside", undefined, true);
  const file = keyForFile({ root: "r1", rel: "site/index.html" });
  assert.deepEqual(asked, [["open", { root: "r1", rel: "site/index.html" }]]);
  assert.deepEqual(told, [{ type: EDITOR_OPEN_PREVIEW, url: URL_OK, title: "index.html", placement: "beside", file, live: true }]);
});
