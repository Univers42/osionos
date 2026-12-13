// The file tab's two desktop choices: how a document opens (preview first, then what the person
// last picked) and "Edit as page" (groot ADR 0100): main decides, this page asks and words the answer.
import assert from "node:assert/strict";
import test from "node:test";

import { openAsPage, openKnownPage, workspaceRefusal } from "../../src/editor-client/pageOfFile.ts";
import { rememberPreviewMode, rememberedPreviewMode } from "../../src/editor-client/previewMode.ts";

const FILE = { root: "d15c5a0be0000001", rel: "docs/notes.omd" };
const PAGE = "11111111-1111-4111-8111-111111111111";

function session(answers: Record<string, Record<string, unknown> | Error>) {
  const asked: string[] = [];
  const told: unknown[] = [];
  const client = { request: async (op: string) => { asked.push(op); const answer = answers[op]; if (!answer || answer instanceof Error) throw answer ?? new Error(op); return answer; } };
  return { asked, told, session: { client, link: { tell: (message: unknown) => { told.push(message); } } } as never };
}

test("a document opens on the preview until the person picks another view, which is then kept", () => {
  const kept = new Map<string, string>();
  const storage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); } };
  assert.equal(rememberedPreviewMode(storage), "preview");
  rememberPreviewMode("split", storage);
  assert.equal(rememberedPreviewMode(storage), "split");
  kept.set([...kept.keys()][0], "sideways");
  assert.equal(rememberedPreviewMode(storage), "preview");
  assert.equal(rememberedPreviewMode({ getItem: () => { throw new Error("blocked"); } }), "preview");
});

test("Edit as page asks main for the workspace, then names the page main gave", async () => {
  const { asked, told, session: s } = session({ asWorkspace: { ok: true, workspaceId: "ws" }, pageOf: { ok: true, pageId: PAGE } });
  assert.equal(await openAsPage(s, FILE), null);
  assert.deepEqual(asked, ["asWorkspace", "pageOf"]);
  assert.deepEqual(told, [{ type: "osionos-editor/open-page", pageId: PAGE }]);
});

test("a no in main's box says nothing and opens nothing; a refusal is worded; no page is said so", async () => {
  const declined = session({ asWorkspace: { ok: true, workspaceId: null, refused: "declined" } });
  assert.equal(await openAsPage(declined.session, FILE), null);
  assert.deepEqual([declined.asked, declined.told], [["asWorkspace"], []]);
  const overlap = session({ asWorkspace: { ok: true, workspaceId: null, refused: "overlap" } });
  assert.match(String(await openAsPage(overlap.session, FILE)), /^This folder contains or sits inside another workspace folder/);
  const down = session({});
  assert.match(String(await openAsPage(down.session, FILE)), /could not be opened as a workspace/);
  const linked = session({ asWorkspace: { ok: true, workspaceId: "ws" }, pageOf: { ok: true, pageId: null } });
  assert.match(String(await openAsPage(linked.session, FILE)), /cannot open as a page/);
  assert.deepEqual(linked.told, []);
});

test("the folder view opens a known page and falls back to text when main names none", async () => {
  const known = session({ pageOf: { ok: true, pageId: PAGE } });
  assert.equal(await openKnownPage(known.session, FILE), true);
  assert.equal(await openKnownPage(session({ pageOf: { ok: true, pageId: null } }).session, FILE), false);
  assert.equal(await openKnownPage(session({}).session, FILE), false);
  assert.equal(workspaceRefusal("busy", "“notes”"), "Another question from ASAP is still open. Answer it, then try again.");
});
