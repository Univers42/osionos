/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   keychain-locked.test.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import "./support/stub-bridge.ts";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const {
  AI_KEY_LOCKED_MESSAGE,
  KEYCHAIN_LOCKED_MESSAGE,
  isLockedError,
  lockedErrorMessage,
} = await import("../../src/shared/api/keychainLock.ts");
const { API_BASE, ApiError } = await import("../../src/shared/api/client.ts");
const { localProviderError, localProviderPanelState } = await import("../../src/features/settings/ai/localProviderModel.ts");
const { ObjectDatabaseError } = await import("../../src/shared/notion-database-sys/src/components/ObjectDatabaseError.tsx");
const { isPermanentDenial } = await import("../../src/shared/notion-database-sys/src/store/live/livePoll.ts");

const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

function withMockFetch(handler: (url: string, init?: RequestInit) => Promise<Response> | Response) {
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => handler(String(input), init)) as typeof fetch;
  return () => {
    globalThis.fetch = original;
  };
}

function withSessionToken(run: () => Promise<void>) {
  const holder = globalThis as Record<string, unknown>;
  const previous = holder.__playgroundUserStore;
  holder.__playgroundUserStore = { getState: () => ({ activeJwt: () => "jwt", activePageJwt: () => "jwt" }) };
  return run().finally(() => {
    if (previous === undefined) delete holder.__playgroundUserStore;
    else holder.__playgroundUserStore = previous;
  });
}

test("lockedErrorMessage: 503+locked and 423+locked are locked; other 503/500 are not", () => {
  const custom = "Custom keychain refusal message.";
  assert.equal(lockedErrorMessage(new ApiError(custom, 503, "locked")), custom);
  assert.equal(lockedErrorMessage({ status: 503, code: "locked", message: "" }), KEYCHAIN_LOCKED_MESSAGE);
  assert.equal(lockedErrorMessage({ status: 503, code: "locked", message: "locked" }), KEYCHAIN_LOCKED_MESSAGE);
  assert.equal(lockedErrorMessage({ status: 423, code: "locked" }), KEYCHAIN_LOCKED_MESSAGE);
  assert.equal(isLockedError({ status: 423, code: "locked" }), true);
  assert.equal(lockedErrorMessage({ status: 503, code: "API_ERROR", message: "locked" }), KEYCHAIN_LOCKED_MESSAGE);
  assert.equal(lockedErrorMessage({ status: 423, code: "API_ERROR", message: "locked" }), KEYCHAIN_LOCKED_MESSAGE);

  assert.equal(lockedErrorMessage({ status: 500, code: "API_ERROR", message: "locked" }), null);
  assert.equal(lockedErrorMessage({ status: 503, code: "API_ERROR", message: "Service unavailable" }), null);
  assert.equal(lockedErrorMessage({ status: 503, code: "unavailable", message: "down" }), null);
  assert.equal(lockedErrorMessage({ status: 500, code: "locked", message: "boom" }), null);
  assert.equal(isLockedError({ status: 500, code: "locked" }), false);
  assert.equal(lockedErrorMessage(null), null);
});

test("listAttached returns kind: locked through the real http-gate client with and without server message", async () => {
  assert.equal(API_BASE, "https://bridge.test");
  await withSessionToken(async () => {
    const restore = withMockFetch(async (url) => {
      if (url.includes("/api/capabilities")) {
        return new Response(JSON.stringify({ capabilities: { h6Attach: true } }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: "locked", message: "Server locked sentence." }), { status: 503 });
    });
    try {
      const { listAttached } = await import("../../src/features/settings/databases/databasesApi.ts");
      const first = await listAttached("ws-1");
      assert.deepEqual(first, { kind: "locked", message: KEYCHAIN_LOCKED_MESSAGE });
    } finally {
      restore();
    }

    const restoreFallback = withMockFetch(async (url) => {
      if (url.includes("/api/capabilities")) {
        return new Response(JSON.stringify({ capabilities: { h6Attach: true } }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: "locked" }), { status: 503 });
    });
    try {
      const { listAttached } = await import("../../src/features/settings/databases/databasesApi.ts");
      const second = await listAttached("ws-2");
      assert.deepEqual(second, { kind: "locked", message: KEYCHAIN_LOCKED_MESSAGE });
    } finally {
      restoreFallback();
    }
  });
});

test("listLiveMounts makes 1 request total after a locked answer and schedules no timer over 5 minutes", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  let requests = 0;
  const restore = withMockFetch(async () => {
    requests += 1;
    return new Response(JSON.stringify({ error: "locked", message: KEYCHAIN_LOCKED_MESSAGE }), { status: 503 });
  });
  try {
    await withSessionToken(async () => {
      const { listLiveMounts } = await import(`../../src/widgets/database-view/model/liveMountCatalog.ts?locked-test=${Date.now()}`);
      await assert.rejects(() => listLiveMounts(), (err: unknown) => isLockedError(err));
      assert.equal(requests, 1);

      await assert.rejects(() => listLiveMounts(), (err: unknown) => isLockedError(err));
      assert.equal(requests, 1, "second call in the same session makes 0 extra requests");

      t.mock.timers.tick(5 * 60 * 1000);
      assert.equal(requests, 1, "no timer re-requests during 5 minutes");
    });
  } finally {
    restore();
    t.mock.timers.reset();
  }
});

test("AI provider model exposes locked and disables both actions when status has locked: true, and maps 423", () => {
  const lockedState = localProviderPanelState({
    configured: true,
    wire: "openai",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o",
    sealed: true,
    locked: true,
  }, false);
  assert.equal(lockedState.locked, true);
  assert.equal(lockedState.lockedMessage, AI_KEY_LOCKED_MESSAGE);
  assert.equal(lockedState.saveDisabled, true);
  assert.equal(lockedState.removeDisabled, true);

  const unlockedState = localProviderPanelState({
    configured: true,
    wire: "openai",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o",
    sealed: true,
  }, false);
  assert.equal(unlockedState.locked, false);
  assert.equal(unlockedState.lockedMessage, null);
  assert.equal(unlockedState.saveDisabled, false);
  assert.equal(unlockedState.removeDisabled, false);

  assert.equal(localProviderError(new ApiError("locked", 423, "locked")), AI_KEY_LOCKED_MESSAGE);
});

test("ObjectDatabaseError renders status text without generic failure or Retry when locked, and isPermanentDenial flags 503 locked", () => {
  assert.equal(isPermanentDenial({ status: 503, code: "locked" }), true);
  assert.equal(isPermanentDenial({ status: 503 }), false);

  const html = renderToStaticMarkup(React.createElement(ObjectDatabaseError, {
    label: "Sales",
    message: KEYCHAIN_LOCKED_MESSAGE,
    locked: true,
    onRetry: () => {},
  }));
  assert.match(html, /role="status"/);
  assert.match(html, /Quit ASAP, open it again and choose Allow/);
  assert.doesNotMatch(html, /Failed to load/);
  assert.doesNotMatch(html, /Retry/);
});

test("DatabasesPanel renders the lockedMessage status before AttachForm and only once in JSX", () => {
  const panel = read("src/features/settings/databases/DatabasesPanel.tsx");
  const statusTag = '<p role="status" className="text-sm text-osio-fg-muted">{lockedMessage}</p>';
  const statusIdx = panel.indexOf(statusTag);
  const attachFormIdx = panel.indexOf("<AttachForm workspaceId");
  assert.notEqual(statusIdx, -1, "locked status paragraph is present");
  assert.notEqual(attachFormIdx, -1, "AttachForm is present");
  assert.ok(statusIdx < attachFormIdx, "locked status appears before AttachForm");
  assert.equal(panel.split("{lockedMessage}").length - 1, 1, "{lockedMessage} appears once in JSX");
});
