import assert from "node:assert/strict";
import test from "node:test";

import { openLocalChat } from "@/features/ai/api/localProvider";

// ASAP Local's own session (groot native/localSession.mjs) gives the page a page token only:
// activeJwt() is null there (0.6.46, measured), so the local clients send activePageJwt(). The chat
// stream is the one that calls fetch itself; the others go through `api`, which needs a server base.
test("ASAP Local's AI chat sends the page token when the session holds no other", async () => {
  const sent: Array<string | null> = [];
  const realFetch = globalThis.fetch;
  const g = globalThis as unknown as Record<string, unknown>;
  g.__playgroundUserStore = { getState: () => ({ activeJwt: () => null, activePageJwt: () => "page-token" }) };
  globalThis.fetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
    sent.push(new Headers(init?.headers).get("authorization"));
    return new Response(JSON.stringify({ sealed: true, connections: [], configured: false }), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  try {
    await openLocalChat([{ role: "user", content: "hi" }]);
  } finally {
    globalThis.fetch = realFetch;
    delete g.__playgroundUserStore;
  }
  assert.deepEqual(sent, ["Bearer page-token"]);
});
