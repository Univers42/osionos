// A failed agent turn offers Retry: the failed answer and the question above
// it leave the thread, and the question is sent again as a fresh turn.

import assert from "node:assert/strict";
import test from "node:test";

import { takeFailedTurn } from "@/widgets/agent-conversation/model/agentRetry";
import type { AgentMessage } from "@/widgets/agent-conversation/model/types";

const msg = (id: string, role: AgentMessage["role"], body: string, error?: string): AgentMessage => ({ id, role, body, createdAt: "2026-12-05T00:00:00Z", error });

test("the failed answer and its question are taken out, the question returned", () => {
  const thread = [msg("a0", "assistant", "hi"), msg("u1", "user", "do it"), msg("a1", "assistant", "", "Claude bridge failed.")];
  const taken = takeFailedTurn(thread, "a1");
  assert.deepEqual(taken?.messages.map((m) => m.id), ["a0"]);
  assert.equal(taken?.prompt, "do it");
});

test("an answer that did not fail, or one with no question above it, is left alone", () => {
  const thread = [msg("a0", "assistant", "hi"), msg("u1", "user", "q"), msg("a1", "assistant", "ok")];
  assert.equal(takeFailedTurn(thread, "a1"), null);
  assert.equal(takeFailedTurn([msg("a0", "assistant", "", "boom")], "a0"), null);
  assert.equal(takeFailedTurn(thread, "missing"), null);
});
