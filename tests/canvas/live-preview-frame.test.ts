// The frame half of the HTML live preview (ruling html-live-preview HL4, HL11, HL12): the menus that
// open a preview to the side or a live one, and the act a preview's own menu sends back, which the
// frame turns into a file tab or a reveal. Only a root and a rel inside the file's own folder ever
// leave main; the frame checks the rel before it names a file.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";

import { desktopMenuItems } from "@/editor-client/desktopMenu";
import { menuRunners } from "@/editor-client/DesktopRowMenu";
import { addFileActions, fileActionItems } from "@/editor-client/fileEditorActions";
import { openerOf } from "@/editor-client/filePreview";
import { fileForKey, keyForFile } from "@/editor-client/fileKeys";
import { previewSibling, runPreviewAct } from "@/editor-client/previewActs";
import { EDITOR_OPEN_PREVIEW, EDITOR_OPEN_TAB, EDITOR_PREVIEW_ACT, readAppToEditor, readEditorToApp } from "@/features/machines/model/editorFrameProtocol";
import { isPreviewRel, previewRelOf } from "@/shared/lib/webTab/previewUrl";

const URL_OK = "asap-preview://pabcdefghijklm234567nopqrst/site/index.html";
const KEY = "abcdefghijklmnop";
const labels = (name: string) => desktopMenuItems({ row: true, file: true, name, held: null, edits: true }).map((item) => item.label);
const sessionOf = (answer: unknown, told: unknown[]) => ({ client: { request: async () => answer }, link: { tell: (message: unknown) => told.push(message) } });

test("a preview URL's rel is its decoded segments after the token; anything else has none", () => {
  assert.equal(previewRelOf(URL_OK), "site/index.html");
  assert.equal(previewRelOf("asap-preview://pabcdefghijklm234567nopqrst/a%20b/c.html"), "a b/c.html");
  assert.equal(previewRelOf("https://example.com/a.html"), null);
  assert.equal(previewRelOf("asap-preview://pabcdefghijklm234567nopqrst/a/../b.html"), null);
});

test("a preview rel is plain segments: no dot segment, no backslash, no control character, bounded", () => {
  for (const rel of ["a.html", "sub/page.html", "a b.png"]) assert.equal(isPreviewRel(rel), true, rel);
  for (const rel of ["", "..", "a/../b", "./a", "/a", "a//b", "a\\b", "a\u0000b", "x".repeat(1025), 7]) assert.equal(isPreviewRel(rel), false, String(rel));
});

test("a live open is kept only as true; any other value leaves the message a plain preview", () => {
  const base = { type: EDITOR_OPEN_PREVIEW, url: URL_OK, title: "index.html", placement: "beside" };
  assert.deepEqual(readEditorToApp({ ...base, live: true }), { ...base, live: true });
  assert.deepEqual(readEditorToApp({ ...base, live: "yes" }), base);
  assert.deepEqual(readEditorToApp(base), base);
});

test("a preview act names a key, one of four actions and, for source or reveal, a checked rel", () => {
  assert.deepEqual(readAppToEditor({ type: EDITOR_PREVIEW_ACT, key: KEY, action: "livePreview" }), { type: EDITOR_PREVIEW_ACT, key: KEY, action: "livePreview" });
  assert.deepEqual(readAppToEditor({ type: EDITOR_PREVIEW_ACT, key: KEY, action: "source", rel: "sub/a.html" }), { type: EDITOR_PREVIEW_ACT, key: KEY, action: "source", rel: "sub/a.html" });
  assert.equal(readAppToEditor({ type: EDITOR_PREVIEW_ACT, key: KEY, action: "delete" }), null);
  assert.equal(readAppToEditor({ type: EDITOR_PREVIEW_ACT, key: "short", action: "preview" }), null);
  assert.equal(readAppToEditor({ type: EDITOR_PREVIEW_ACT, key: KEY, action: "source", rel: "../etc/passwd" }), null);
  assert.equal(readAppToEditor({ type: EDITOR_PREVIEW_ACT, key: KEY, action: "reveal", rel: "a\\b" }), null);
});

test("a sibling is the rel inside the file's own folder, and a bad rel is no file", () => {
  assert.deepEqual(previewSibling({ root: "r1", rel: "site/index.html" }, "css/a.css"), { root: "r1", rel: "site/css/a.css" });
  assert.deepEqual(previewSibling({ root: "r1", rel: "cv.pdf" }, "cv.pdf"), { root: "r1", rel: "cv.pdf" });
  assert.equal(previewSibling({ root: "r1", rel: "site/index.html" }, ".."), null);
});

test("Show Source opens the shown page's file as a tab; Reveal hands its key to the tree", async () => {
  const key = keyForFile({ root: "r1", rel: "site/index.html" });
  const told: unknown[] = [];
  const revealed: string[] = [];
  const at = { reveal: (shown: string) => revealed.push(shown), tell: () => undefined };
  await runPreviewAct(sessionOf({}, told), { type: EDITOR_PREVIEW_ACT, key, action: "source", rel: "about.html" }, at);
  const about = keyForFile({ root: "r1", rel: "site/about.html" });
  assert.deepEqual(told, [{ type: EDITOR_OPEN_TAB, key: about, title: "about.html" }]);
  await runPreviewAct(sessionOf({}, told), { type: EDITOR_PREVIEW_ACT, key, action: "reveal" }, at);
  assert.deepEqual(revealed, [key]);
  assert.deepEqual(fileForKey(about), { root: "r1", rel: "site/about.html" });
});

test("a preview act on a key this frame does not know does nothing", async () => {
  const told: unknown[] = [];
  await runPreviewAct(sessionOf({ ok: true, viewer: "browser", url: URL_OK }, told), { type: EDITOR_PREVIEW_ACT, key: "zzzzzzzzzzzzzzzzzzzz", action: "preview" }, { reveal: () => undefined, tell: () => undefined });
  assert.deepEqual(told, []);
});

test("a live preview act asks main for the file and opens it beside, marked live", async () => {
  const key = keyForFile({ root: "r1", rel: "site/index.html" });
  const told: unknown[] = [];
  await runPreviewAct(sessionOf({ ok: true, viewer: "browser", url: URL_OK }, told), { type: EDITOR_PREVIEW_ACT, key, action: "livePreview" }, { reveal: () => undefined, tell: () => undefined });
  assert.deepEqual(told, [{ type: EDITOR_OPEN_PREVIEW, url: URL_OK, title: "index.html", placement: "beside", file: key, live: true }]);
});

test("the opener adds live only when asked", async () => {
  const told: unknown[] = [];
  await openerOf(sessionOf({ ok: true, viewer: "browser", url: URL_OK }, told), "r1", () => undefined)("site/index.html", "here");
  assert.equal("live" in (told[0] as object), false);
});

test("the tree offers Open Preview to the Side on any preview type, and Open Live Preview on HTML only", () => {
  assert.deepEqual(labels("index.html").filter((label) => /Preview/.test(label)), ["Open Preview to the Side", "Open Live Preview", "Open Preview Full Size"]);
  assert.deepEqual(labels("cv.pdf").filter((label) => /Preview/.test(label)), ["Open Preview to the Side", "Open Preview Full Size"]);
  assert.equal(labels("notes.md").some((label) => /Preview/.test(label)), false);
});

test("the tree's Open Live Preview asks for a live preview beside", () => {
  const asked: unknown[] = [];
  const request = { open: () => undefined } as unknown as Parameters<typeof menuRunners>[0];
  const noop = () => undefined;
  const run = menuRunners(request, { clip: {} as never, onClipFailed: noop, onHost: noop, onAllowEdits: noop, onMakeReadOnly: noop, onOpenToSide: noop, onPreview: (...args) => asked.push(args) });
  run.livePreview();
  run.preview();
  assert.deepEqual(asked, [["beside", true], ["beside"]]);
});

test("an HTML file's editor menu adds both previews in their own group; other files do not", () => {
  assert.deepEqual(fileActionItems("mac", true).filter((item) => item.group === "9_preview").map((item) => [item.id, item.label]), [["openPreview", "Open Preview to the Side"], ["openLivePreview", "Open Live Preview"]]);
  assert.equal(fileActionItems("mac").length, 5);
  const ran: string[] = [];
  const groups = new Set<string>();
  addFileActions({ addAction: (action) => { groups.add(action.contextMenuGroupId); return { dispose: () => undefined }; } }, "mac", (id) => ran.push(id), true);
  assert.equal(groups.size, 3);
  for (const group of groups) assert.ok(group > "9_cutcopypaste", group);
});
