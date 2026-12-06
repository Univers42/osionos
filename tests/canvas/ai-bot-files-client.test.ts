// H4: the client of /context/items lists only the bot-file kinds, sends agentId to attach
// (null to detach), archives with DELETE, and a 404 (feature off) reads as an empty list.

import assert from "node:assert/strict";
import test from "node:test";

import { setAiTransport } from "../../src/features/ai/api/aiClient";
import { archiveBotFile, createBotFile, listBotFiles, updateBotFile } from "../../src/features/ai/api/botFilesClient";

interface Call {
  method: string;
  url: string;
  body: unknown;
}

const json = (body: unknown, status = 200): Response =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function stub(answer: (call: Call) => Response): Call[] {
  const calls: Call[] = [];
  setAiTransport(async (input, init) => {
    const call = { method: String(init?.method), url: String(input), body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(call);
    return answer(call);
  });
  return calls;
}

const item = (over: Record<string, unknown> = {}) => ({
  id: "i1", kind: "rule", scope: "user", agentId: null, slug: "tone", name: "Tone", description: "d", body: "b",
  version: 1, createdBy: "u", updatedBy: "u", updatedAt: "2026-12-06T00:00:00.000Z", ...over,
});

test("list keeps the six bot-file kinds and drops hooks and malformed rows", async () => {
  stub(() => json({ items: [item(), item({ id: "h", kind: "hook" }), { id: 3 }, item({ id: "n", kind: "notes", agentId: "analyst" })] }));
  const files = await listBotFiles();
  assert.deepEqual(files.map((file) => [file.id, file.kind, file.agentId]), [["i1", "rule", null], ["n", "notes", "analyst"]]);
});

test("a 404 means the feature is off: an empty list, no error", async () => {
  stub(() => json({ code: "not_found" }, 404));
  assert.deepEqual(await listBotFiles(), []);
});

test("create sends the draft and the bot; update sends agentId null to detach; archive is DELETE", async () => {
  const calls = stub((call) => (call.method === "DELETE" ? new Response(null, { status: 204 }) : json(item({ agentId: "guide" }), call.method === "POST" ? 201 : 200)));
  const draft = { slug: "tone", name: "Tone", description: "d", body: "b" };
  assert.equal((await createBotFile("rule", draft, "guide")).agentId, "guide");
  await updateBotFile("i1", draft, null);
  await archiveBotFile("i/1");
  assert.deepEqual(calls.map((call) => [call.method, call.url.replace(/^.*\/context/, "/context")]), [
    ["POST", "/context/items"], ["PUT", "/context/items/i1"], ["DELETE", "/context/items/i%2F1"],
  ]);
  assert.deepEqual(calls[0]?.body, { kind: "rule", ...draft, agentId: "guide" });
  assert.deepEqual(calls[1]?.body, { name: "Tone", description: "d", body: "b", agentId: null });
});
