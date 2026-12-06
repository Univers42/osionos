// Bots BT12-BT14 in the client: the starter's own write.applied places the bot cursor,
// in a store of its own, never in the collab member cursor map (BT15-BT17 stay blocked).

import assert from "node:assert/strict";
import test from "node:test";

import "./support/memory-local-storage.ts";

import { assistantTurn, type TurnStore } from "@/features/chat/model/assistantTurn";
import { botCursorFromEvent, useBotCursor } from "@/features/chat/model/botCursor";
import { dispatchRunEvent } from "@/features/chat/model/runEventDispatch";
import { useCollabStore } from "@/features/collab/store/useCollabStore";

const APPLIED = { approvalId: "a1", tool: "add_blocks", target: "p1", summary: "Added 1 block", decidedBy: "auto:auto", undoable: true };
const noop = () => undefined;
const turn = () => {
  const store = { messages: () => [], addMessage: noop, patchMessage: noop, conversationTitle: () => "", writeTitle: noop, noteTruncated: noop } as unknown as TurnStore;
  return assistantTurn(store, "m1", "c1");
};

test("a write.applied frame with a block id places the cursor of the robot that wrote it", () => {
  const builtin = { kind: "builtin", id: "analyst", name: "Analyst", version: 1 };
  assert.deepEqual(botCursorFromEvent({ ...APPLIED, blockId: "b1", agent: builtin }), { pageId: "p1", blockId: "b1", bot: "analyst", name: "Analyst", move: 0 });
  assert.deepEqual(botCursorFromEvent({ ...APPLIED, blockId: "b1", agent: null }, 3), { pageId: "p1", blockId: "b1", bot: "assistant", name: "Assistant", move: 3 });
  const custom = { kind: "custom", id: "u-1", name: "Ledger bot", version: 2 };
  assert.deepEqual(botCursorFromEvent({ ...APPLIED, blockId: "b1", agent: custom })?.name, "Ledger bot");
  assert.equal(botCursorFromEvent({ ...APPLIED, blockId: "b1", agent: custom })?.bot, "assistant");
});

test("no block id, or no page, places no cursor (older service, non-block write)", () => {
  assert.equal(botCursorFromEvent({ ...APPLIED }), null);
  assert.equal(botCursorFromEvent({ ...APPLIED, blockId: 7 }), null);
  assert.equal(botCursorFromEvent({ ...APPLIED, blockId: "b1", target: undefined }), null);
});

test("the starter's run stream moves the bot cursor and leaves the member cursor map alone", () => {
  useBotCursor.getState().clear();
  const members = useCollabStore.getState().cursors;
  dispatchRunEvent("write.applied", { ...APPLIED }, turn());
  assert.equal(useBotCursor.getState().cursor, null);
  dispatchRunEvent("write.applied", { ...APPLIED, blockId: "b1" }, turn());
  dispatchRunEvent("write.applied", { ...APPLIED, blockId: "b1" }, turn());
  const cursor = useBotCursor.getState().cursor;
  assert.equal(cursor?.blockId, "b1");
  assert.equal(cursor?.move, 2, "the same block written twice moves twice, so it flashes twice");
  assert.equal(useCollabStore.getState().cursors, members);
  assert.equal(useCollabStore.getState().cursors.size, 0);
  useBotCursor.getState().clear();
  assert.equal(useBotCursor.getState().cursor, null);
});
