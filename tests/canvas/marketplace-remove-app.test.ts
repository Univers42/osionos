/**
 * Removing a custom app (groot ADR 0087): the client sends DELETE to the app's own route,
 * reports a refusal as false instead of throwing, and the button asks before it acts.
 */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const CLIENT_STUB = `
export const API_BASE = "http://bridge.test";
export const IS_LOCAL_FILES_EDITION = false;
export function getActivePageJwt() { return "jwt"; }
export function getActivePageUserId() { return "user-1"; }
async function send(method, path) {
  const res = await globalThis.__removeFetch(path, { method });
  if (!res.ok) throw new Error(method + " " + path + " failed");
  return res.json();
}
export const api = {
  get: (path) => send("GET", path),
  post: (path) => send("POST", path),
  patch: (path) => send("PATCH", path),
  delete: (path) => send("DELETE", path),
};
`;
const url = (code: string): string => `data:text/javascript,${encodeURIComponent(code)}`;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/shared/api/client") return { url: url(CLIENT_STUB), shortCircuit: true };
    const resolved = nextResolve(specifier, context);
    if (resolved.url.endsWith("/src/shared/api/client.ts")) return { url: url(CLIENT_STUB), shortCircuit: true };
    return resolved;
  },
});

const calls: Array<{ path: string; method: string }> = [];
let status = 200;
Reflect.set(globalThis, "__removeFetch", async (path: string, init: { method: string }) => {
  calls.push({ path, method: init.method });
  return new Response(JSON.stringify(status === 200 ? { ok: true, deletedIds: [] } : { ok: false }), { status });
});

const { removeApp } = await import("@/features/marketplace/model/useMarketplaceApps");
const { RemoveAppButton } = await import("@/features/marketplace/ui/RemoveAppButton");

const APP = "a6a6a6a6-1111-4111-8111-a6a6a6a6a6a6";

test("removeApp sends DELETE to the app's own route and reports success", async () => {
  status = 200;
  assert.equal(await removeApp(APP), true);
  assert.deepEqual(calls.at(-1), { path: `/api/marketplace/apps/${APP}`, method: "DELETE" });
});

test("removeApp answers false when the bridge refuses, without throwing", async () => {
  status = 404;
  assert.equal(await removeApp(APP), false);
});

test("a removal is told to whoever listens, once it is done and not when it was refused", async () => {
  const { onAppRemoved } = await import("@/features/marketplace/model/appRemoved");
  const told: string[] = [];
  const stop = onAppRemoved((appId) => told.push(appId));
  status = 404;
  await removeApp(APP);
  assert.deepEqual(told, []);
  status = 200;
  await removeApp(APP);
  assert.deepEqual(told, [APP]);
  stop();
  await removeApp(APP);
  assert.deepEqual(told, [APP], "a listener that left hears nothing more");
});

test("the button only offers removal until it is clicked: nothing is confirmed up front", () => {
  const html = renderToStaticMarkup(React.createElement(RemoveAppButton, { onRemove: () => assert.fail("must not run on render") }));
  assert.match(html, />Remove app</);
  assert.doesNotMatch(html, /Confirm remove app/);
});
