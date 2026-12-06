// H4: the bot-files store loads a user's files once, and a save or an archive changes
// the list in place, so the Library (which subscribes to it) shows the edit at once.

import assert from "node:assert/strict";
import test from "node:test";

import { setAiTransport } from "../../src/features/ai/api/aiClient";
import { useBotFilesStore } from "../../src/features/ai/model/botFilesStore";

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const item = (id: string, over: Record<string, unknown> = {}) => ({
  id, kind: "rule", scope: "user", agentId: null, slug: "tone", name: "Tone", description: "d", body: "b",
  version: 1, createdBy: "u", updatedBy: "u", updatedAt: "2026-12-06T00:00:00.000Z", ...over,
});
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test("ensure lists once per user; save upserts; archive removes", async () => {
  let lists = 0;
  setAiTransport(async (input, init) => {
    const method = String(init?.method);
    if (method === "GET") { lists += 1; return json({ items: [item("a")] }); }
    if (method === "POST") return json(item("b", { kind: "notes", slug: "notes", agentId: "guide" }), 201);
    if (method === "PUT") return json(item("a", { body: "changed", agentId: null }));
    return new Response(null, { status: 204 });
  });
  const store = useBotFilesStore.getState();
  store.ensure("u1");
  store.ensure("u1");
  await settle();
  assert.equal(lists, 1);
  assert.deepEqual(useBotFilesStore.getState().files.map((file) => file.id), ["a"]);
  const draft = { slug: "notes", name: "Notes", description: "Notes", body: "x" };
  await useBotFilesStore.getState().save({ kind: "notes", draft, agentId: "guide" });
  await useBotFilesStore.getState().save({ id: "a", kind: "rule", draft, agentId: null });
  assert.deepEqual(useBotFilesStore.getState().files.map((file) => [file.id, file.body]), [["a", "changed"], ["b", "b"]]);
  await useBotFilesStore.getState().archive("b");
  assert.deepEqual(useBotFilesStore.getState().files.map((file) => file.id), ["a"]);
  useBotFilesStore.getState().ensure("u2");
  assert.deepEqual(useBotFilesStore.getState().files, [], "another user never sees the first one's files");
  await settle();
  assert.equal(lists, 2);
});
