// A row dragged from one desktop frame onto another (groot machines-writes amendment 3, MW69-MW76,
// restated without the arm gate as amendment 7, MW104-MW107): the row carries a nonce main redeems
// once, the source tells main what it names on a dragstart a person made, and a target hands the
// nonce back only on a drop a person made, onto an editable folder.
import assert from "node:assert/strict";
import test from "node:test";

import { createDragLedger, onPageTookDrag, pageTookDrag } from "../../src/editor-client/diskDrags.ts";
import { fsError } from "../../src/features/ide/vfs/errors.ts";
import { DRAG_TOKEN_MIME, dropForeign, effectsOf, takesForeign } from "../../src/features/ide/ui/explorerForeignDrops.ts";
import { EXPLORER_DRAG_MIME, acceptsDragOver, rowDragData } from "../../src/features/ide/ui/WorkspaceExplorerRow.tsx";

const ROOT_A = "d15c5a0be0000001";
const ROOT_M = "m4ch1ne000000001";
const NONCE = /^[a-z0-9]{16,32}$/;

type Sent = { op: string; fields: Record<string, unknown> };

function fakeClient(answer: (op: string) => Promise<Record<string, unknown>> = async () => ({ ok: true })) {
  const sent: Sent[] = [];
  return { sent, request: (op: string, fields: Record<string, unknown>) => { sent.push({ op, fields }); return answer(op); } };
}

function frame(client = fakeClient(), edits = true) {
  const ledger = createDragLedger(undefined, client);
  const told: Array<string | null> = [];
  return { client, ledger, told, forRoot: (root: string) => ledger.forRoot(root, { edits: () => edits, told: (line) => told.push(line) }) };
}

function dropEvent(data: Record<string, string>, { trusted = true, alt = false } = {}) {
  return { isTrusted: trusted, altKey: alt, dataTransfer: { types: Object.keys(data), getData: (flavour: string) => data[flavour] ?? "" } };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test("MW69: the row carries one nonce under both flavours, and main is told what it names", () => {
  const source = frame();
  const data = rowDragData(source.forRoot(ROOT_M), "docs/a.txt", `${ROOT_M}:docs/a.txt`, true);
  assert.deepEqual(data.map(([flavour]) => flavour), [EXPLORER_DRAG_MIME, DRAG_TOKEN_MIME]);
  const [[, local], [, token]] = data;
  assert.equal(local, token);
  assert.match(token, NONCE);
  assert.ok(!token.includes("/") && !token.includes(ROOT_M) && !token.includes("docs"), "MW73: no rel or root");
  assert.deepEqual(source.client.sent, [{ op: "dragBegin", fields: { nonce: token, root: ROOT_M, rel: "docs/a.txt" } }]);
});

test("MW69: copy and move both allowed for a frame that shares drags with main, move only otherwise", () => {
  assert.equal(effectsOf(frame().forRoot(ROOT_A)), "copyMove");
  assert.equal(effectsOf(createDragLedger().forRoot(ROOT_A)), "move");
});

test("MW104: a scripted dragstart tells main nothing", () => {
  const source = frame();
  rowDragData(source.forRoot(ROOT_A), "a.txt", undefined, false);
  assert.deepEqual(source.client.sent, []);
});

test("MW105: the next drag revokes a token whose dragend never came", () => {
  const source = frame();
  const drags = source.forRoot(ROOT_A);
  const [[, first]] = rowDragData(drags, "a.txt", undefined, true);
  const [[, second]] = rowDragData(drags, "b.txt", undefined, true);
  assert.deepEqual(source.client.sent.map(({ op }) => op), ["dragBegin", "dragRevoke", "dragBegin"]);
  assert.deepEqual(source.client.sent[1], { op: "dragRevoke", fields: { token: first } });
  drags.end("none");
  assert.deepEqual(source.client.sent.at(-1), { op: "dragRevoke", fields: { token: second } });
  const sent = source.client.sent.length;
  drags.end("none");
  assert.equal(source.client.sent.length, sent, "the token is revoked once");
});

test("MW74: a drag that landed nowhere revokes; one that landed does not", () => {
  const source = frame();
  const drags = source.forRoot(ROOT_A);
  const [[, token]] = rowDragData(drags, "a.txt", undefined, true);
  drags.end("none");
  assert.deepEqual(source.client.sent.at(-1), { op: "dragRevoke", fields: { token } });
  rowDragData(drags, "b.txt", undefined, true);
  const before = source.client.sent.length;
  drags.end("move");
  assert.equal(source.client.sent.length, before);
});

// ADR 0125 TD-15: a row dropped in a page body; the page's read is the ack.
test("TD-15: a page's read revokes the token of a drag that landed, whatever its effect, once", () => {
  for (const effect of ["move", "copy", "link"] as const) {
    const source = frame();
    const drags = source.forRoot(ROOT_A);
    const [[, token]] = rowDragData(drags, "a.txt", undefined, true);
    drags.end(effect);
    assert.ok(!source.client.sent.some(({ op }) => op === "dragRevoke"), `${effect}: nothing revoked at dragend`);
    source.ledger.pageTook();
    assert.deepEqual(source.client.sent.at(-1), { op: "dragRevoke", fields: { token } }, effect);
    source.ledger.pageTook();
    assert.equal(source.client.sent.filter(({ op }) => op === "dragRevoke").length, 1, `${effect}: revoked once`);
  }
});

test("TD-15: the read reaches every mounted ledger, and none after it unmounts", () => {
  const source = frame();
  const [[, token]] = rowDragData(source.forRoot(ROOT_A), "a.txt", undefined, true);
  const stop = onPageTookDrag(source.ledger.pageTook);
  pageTookDrag();
  stop();
  assert.deepEqual(source.client.sent.at(-1), { op: "dragRevoke", fields: { token } });
  rowDragData(source.forRoot(ROOT_A), "b.txt", undefined, true);
  const sent = source.client.sent.length;
  pageTookDrag();
  assert.equal(source.client.sent.length, sent);
});

test("MW75: a row dropped back in its own folder moves there and its nonce dies in main", () => {
  const source = frame();
  const drags = source.forRoot(ROOT_A);
  const [[, token]] = rowDragData(drags, "a/x.txt", undefined, true);
  assert.equal(drags.claim(token), "a/x.txt");
  assert.deepEqual(source.client.sent.at(-1), { op: "dragRevoke", fields: { token } });
  assert.equal(dropForeign(drags, dropEvent({ [EXPLORER_DRAG_MIME]: token, [DRAG_TOKEN_MIME]: token }), ""), false);
  assert.ok(!source.client.sent.some(({ op }) => op === "dropTransfer"));
});

test("MW70/MW73: another frame takes the token on a person's drop; Alt copies, the default cuts", async () => {
  const target = frame();
  const drags = target.forRoot(ROOT_A);
  assert.equal(takesForeign(drags, [EXPLORER_DRAG_MIME, DRAG_TOKEN_MIME]), true);
  assert.equal(drags.claim("f00d"), null, "the same-frame path finds nothing of its own");
  assert.equal(dropForeign(drags, dropEvent({ [DRAG_TOKEN_MIME]: "f00d" }), "docs"), true);
  assert.equal(dropForeign(drags, dropEvent({ [DRAG_TOKEN_MIME]: "beef" }, { alt: true }), ""), true);
  assert.deepEqual(target.client.sent, [
    { op: "dropTransfer", fields: { token: "f00d", root: ROOT_A, toDir: "docs", mode: "cut" } },
    { op: "dropTransfer", fields: { token: "beef", root: ROOT_A, toDir: "", mode: "copy" } },
  ]);
  await settle();
  assert.deepEqual(target.told, [null, null]);
});

test("MW107: the target needs a drop a person made onto an editable folder, and no drag of its own there", () => {
  const target = frame();
  const drags = target.forRoot(ROOT_A);
  assert.equal(dropForeign(drags, dropEvent({ [DRAG_TOKEN_MIME]: "f00d" }, { trusted: false }), ""), false);
  const readOnly = frame(fakeClient(), false).forRoot(ROOT_A);
  assert.equal(takesForeign(readOnly, [DRAG_TOKEN_MIME]), false);
  assert.equal(dropForeign(readOnly, dropEvent({ [DRAG_TOKEN_MIME]: "f00d" }), ""), false);
  assert.ok(!target.client.sent.some(({ op }) => op === "dropTransfer"));
  rowDragData(drags, "own.txt", undefined, true);
  assert.equal(takesForeign(drags, [DRAG_TOKEN_MIME]), false, "its own drag of that folder is the same-frame path");
  drags.end("move");
  assert.equal(takesForeign(drags, [DRAG_TOKEN_MIME]), true);
  assert.equal(dropForeign(drags, dropEvent({ [DRAG_TOKEN_MIME]: "f00d" }), ""), true);
});

test("MW76: a drop from the system carries no token and never reaches main; the token is never text", () => {
  const target = frame();
  const drags = target.forRoot(ROOT_A);
  const fromOs = dropEvent({ Files: "", "text/plain": "f00d" });
  assert.equal(takesForeign(drags, fromOs.dataTransfer.types), false);
  assert.equal(dropForeign(drags, fromOs, ""), false);
  assert.deepEqual(target.client.sent, []);
  const data = rowDragData(frame().forRoot(ROOT_A), "a.txt", `${ROOT_A}:a.txt`, true);
  assert.ok(!data.some(([flavour]) => flavour === "text/plain"));
});

test("a drop main refuses is worded, not thrown", async () => {
  const target = frame(fakeClient(async () => { throw fsError("NotFound"); }));
  dropForeign(target.forRoot(ROOT_A), dropEvent({ [DRAG_TOKEN_MIME]: "f00d" }), "");
  await settle();
  assert.equal(target.told.length, 1);
  assert.match(target.told[0] ?? "", /drag/i);
});

function overEvent(types: string[], alt: boolean) {
  const seen = { prevented: false };
  return { seen, event: { altKey: alt, preventDefault: () => { seen.prevented = true; }, dataTransfer: { types, dropEffect: "unset" } } };
}

test("MW91: over a row or the root, Alt makes a foreign drag a copy and leaves the frame's own drag a move", () => {
  const source = frame();
  const drags = source.forRoot(ROOT_A);
  const types = rowDragData(drags, "a.txt", undefined, true).map(([flavour]) => flavour);
  const own = overEvent(types, true);
  assert.equal(acceptsDragOver(drags, own.event), true);
  assert.equal(own.seen.prevented, true);
  assert.equal(own.event.dataTransfer.dropEffect, "unset", "the own drag allows move only, so Alt changes nothing");

  const target = frame().forRoot(ROOT_M);
  const copy = overEvent([DRAG_TOKEN_MIME], true);
  assert.equal(acceptsDragOver(target, copy.event), true);
  assert.equal(copy.event.dataTransfer.dropEffect, "copy");
  const cut = overEvent([DRAG_TOKEN_MIME], false);
  acceptsDragOver(target, cut.event);
  assert.equal(cut.event.dataTransfer.dropEffect, "move");

  const system = overEvent(["Files"], true);
  assert.equal(acceptsDragOver(target, system.event), false);
  assert.equal(system.seen.prevented, false);
});
