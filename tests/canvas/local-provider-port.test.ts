import assert from "node:assert/strict";
import test from "node:test";

import { localProviderPort, turnsFor } from "@/features/ai/model/localProviderPort";

type Seen = Array<[string, unknown]>;

function withFetch(response: () => Response, body: { sent?: unknown }) {
  const original = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    body.sent = JSON.parse(String(init?.body));
    return response();
  }) as typeof fetch;
  return () => { globalThis.fetch = original; };
}

const sse = (text: string) => new Response(text, { status: 200, headers: { "Content-Type": "text/event-stream" } });

test("turnsFor keeps the conversation, drops empty turns and ends with the question once", () => {
  const history = [{ role: "user" as const, content: "hi" }, { role: "assistant" as const, content: " " }];
  assert.deepEqual(turnsFor(history, "next"), [{ role: "user", content: "hi" }, { role: "user", content: "next" }]);
  assert.deepEqual(turnsFor([{ role: "user", content: "same" }], "same"), [{ role: "user", content: "same" }]);
  const long = Array.from({ length: 60 }, (_, i) => ({ role: "user" as const, content: `m${i}` }));
  assert.equal(turnsFor(long, "q").length, 41);
});

test("a streamed answer becomes text deltas and ends with done", async () => {
  const body: { sent?: unknown } = {};
  const restore = withFetch(() => sse('data: {"choices":[{"delta":{"content":"Hel"}}]}\n\ndata: {"choices":[{"delta":{"content":"lo"}}]}\n\ndata: [DONE]\n\n'), body);
  const seen: Seen = [];
  try {
    await localProviderPort(() => [{ role: "assistant", content: "earlier" }]).stream!({ conversationId: "c", text: "q" }, (e, d) => seen.push([e, d]));
  } finally { restore(); }
  assert.deepEqual(body.sent, { messages: [{ role: "assistant", content: "earlier" }, { role: "user", content: "q" }] });
  assert.deepEqual(seen.map(([e]) => e), ["run.started", "text.delta", "text.delta", "done"]);
  assert.equal(seen.filter(([e]) => e === "text.delta").map(([, d]) => (d as { text: string }).text).join(""), "Hello");
});

test("a refused request and a mid-stream error both end as a readable error", async () => {
  const restore = withFetch(() => new Response(JSON.stringify({ error: "provider_auth" }), { status: 502 }), {});
  const seen: Seen = [];
  try {
    await localProviderPort(() => []).stream!({ conversationId: "c", text: "q" }, (e, d) => seen.push([e, d]));
  } finally { restore(); }
  assert.deepEqual(seen.map(([e]) => e), ["error"]);
  assert.equal((seen[0][1] as { code: string }).code, "provider_auth");

  const restore2 = withFetch(() => sse('data: {"choices":[{"delta":{"content":"a"}}]}\n\nevent: error\ndata: {"code":"provider_rate_limited"}\n\n'), {});
  const seen2: Seen = [];
  try {
    await localProviderPort(() => []).stream!({ conversationId: "c", text: "q" }, (e, d) => seen2.push([e, d]));
  } finally { restore2(); }
  assert.deepEqual(seen2.map(([e]) => e), ["run.started", "text.delta", "error"]);
});

test("complete sends the whole message list it was given", async () => {
  const body: { sent?: unknown } = {};
  const restore = withFetch(() => sse('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n'), body);
  let result;
  try {
    result = await localProviderPort(() => []).complete({ connectorId: "x", model: "m", messages: [{ role: "system", content: "s" }, { role: "user", content: "u" }] });
  } finally { restore(); }
  assert.equal(result.content, "ok");
  assert.deepEqual(body.sent, { messages: [{ role: "system", content: "s" }, { role: "user", content: "u" }] });
});
