// Ruling R265 (groot, asap #265): a local file tab says, in one quiet line, that another account
// can change a folder on the way. Main's chainCheck answer maps to that line, its repair sentences
// speak of this computer, and Make private… is offered only where main can narrow the folders.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  LOCAL_PRIVATE_WORDS,
  SHARED_CHAIN_LINE,
  SharedChainBar,
  sharedChainLine,
  sharedChainOf,
} from "@/editor-client/SharedChainNotice";
import { makePrivateOutcome, requestMakePrivate, type MakePrivateClient } from "@/editor-client/useMakePrivate";
import { wireError } from "@/features/ide/vfs/nodeFsClient";

test("main's chainCheck answer maps to quiet, a line with the button, or a line with a sentence", () => {
  assert.deepEqual(sharedChainOf({ ok: true, shared: false }), { shared: false });
  assert.deepEqual(sharedChainOf({ ok: true, shared: true }), { shared: true, repair: null });
  assert.deepEqual(sharedChainOf({ ok: true, shared: true, repair: "root" }), { shared: true, repair: "root" });
  for (const answer of [null, "shared", { error: "Unsupported" }, { ok: true, shared: "yes" }, { ok: true, shared: true, repair: "special" }]) {
    assert.deepEqual(sharedChainOf(answer), { shared: false });
  }
});

test("the line is the same for every shared chain; only someone else's folder adds whose it is", () => {
  assert.equal(sharedChainLine({ shared: false }), null);
  assert.equal(sharedChainLine({ shared: true, repair: null }), SHARED_CHAIN_LINE);
  assert.equal(SHARED_CHAIN_LINE, "Other accounts on this computer can change a folder on the way to this file.");
  assert.equal(
    sharedChainLine({ shared: true, repair: "root" }),
    `${SHARED_CHAIN_LINE} A folder on the way belongs to this computer's administrator, so only they can make it private.`,
  );
});

test("the bar offers Make private… only when given it, and can always be dismissed", () => {
  const offered = renderToStaticMarkup(React.createElement(SharedChainBar, { line: SHARED_CHAIN_LINE, onMakePrivate: () => undefined, onDismiss: () => undefined }));
  assert.match(offered, /role="status"/);
  assert.match(offered, /Make private…/);
  assert.match(offered, /aria-label="Dismiss"/);
  const told = renderToStaticMarkup(React.createElement(SharedChainBar, { line: "x", onDismiss: () => undefined }));
  assert.doesNotMatch(told, /Make private…/);
  assert.match(told, /aria-label="Dismiss"/);
});

test("this computer's Make private… answers speak of this computer and never of a refused write", () => {
  assert.deepEqual(makePrivateOutcome(wireError("PermissionDenied", "shared-path"), LOCAL_PRIVATE_WORDS), {
    line: "Some folders could not be made private. Your saves here still work.",
  });
  for (const [repair, line] of Object.entries(LOCAL_PRIVATE_WORDS.repairs)) {
    assert.deepEqual(makePrivateOutcome({ error: "PermissionDenied", why: "cannot-repair", repair }, LOCAL_PRIVATE_WORDS), { line });
    assert.doesNotMatch(line, /machine|will not write/);
  }
  assert.equal(makePrivateOutcome({ ok: true, private: true, changed: 1, of: 1 }, LOCAL_PRIVATE_WORDS), "retry");
});

test("requestMakePrivate sends one makePrivate for the file and words its answer as asked", async () => {
  const sent: Array<[string, unknown]> = [];
  const client: MakePrivateClient = {
    request: async (op: string, fields: unknown) => {
      sent.push([op, fields]);
      return { error: "PermissionDenied", why: "cannot-repair", repair: "other" };
    },
  } as MakePrivateClient;
  const outcome = await requestMakePrivate(client, "r1", "notes/a.md", LOCAL_PRIVATE_WORDS);
  assert.deepEqual(sent, [["makePrivate", { root: "r1", rel: "notes/a.md" }]]);
  assert.deepEqual(outcome, { line: LOCAL_PRIVATE_WORDS.repairs.other });
});
