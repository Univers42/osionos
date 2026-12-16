// groot ADR 0092: the files-only Local edition serves a short list of routes on app://osionos.
// The app asks nothing else there, so no 404 reaches Chromium's console; every other edition's
// fetch is returned untouched.

import assert from "node:assert/strict";
import test from "node:test";

import { localFilesOnlyFetch, servedLocally } from "../../src/shared/api/localFilesRoutes.ts";

test("matches the served list by method and path, page ids included", () => {
  assert.equal(servedLocally("get", "/api/pages/p-1"), true);
  assert.equal(servedLocally("PATCH", "/api/pages/p-1/"), true);
  assert.equal(servedLocally("GET", "/api/pages/home-dashboard:w/config"), false);
  assert.equal(servedLocally("POST", "/api/pages/all"), false);
  assert.equal(servedLocally("GET", "/api/machines"), false);
  assert.equal(servedLocally("GET", "/api/account/self-data/my-tasks"), true);
  assert.equal(servedLocally("GET", "/api/account/self-data/my-tasks/x"), false);
  assert.equal(servedLocally("DELETE", "/api/account/self-data/my-tasks"), false);
  assert.equal(servedLocally("POST", "/api/databases/d-1/tables/inventory"), true);
  assert.equal(servedLocally("GET", "/api/databases/d-1/probe"), true);
});

test("the machines the Explorer adds over SSH are listed, added, connected and forgotten locally", () => {
  const ID = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
  assert.equal(servedLocally("GET", "/api/systems"), true);
  assert.equal(servedLocally("POST", "/api/systems"), true);
  assert.equal(servedLocally("POST", `/api/systems/${ID}/connect`), true);
  assert.equal(servedLocally("DELETE", `/api/systems/${ID}`), true);
  assert.equal(servedLocally("GET", `/api/systems/${ID}`), false);
  assert.equal(servedLocally("DELETE", "/api/systems"), false);
});

test("in the files edition, an unserved route is a 404 that never reaches the network", async () => {
  const seen: string[] = [];
  const inner = async (input: string, init?: RequestInit) => { seen.push(`${init?.method ?? "GET"} ${input}`); return new Response("{}"); };
  const local = localFilesOnlyFetch("app://osionos", inner);
  const refused = await local("app://osionos/api/invites/mine");
  assert.deepEqual([refused.status, await refused.json()], [404, { error: "not_served" }]);
  await local("app://osionos/api/pages/p-1", { method: "PATCH" });
  assert.deepEqual(seen, ["PATCH app://osionos/api/pages/p-1"]);
});

test("every other edition gets its own fetch back", () => {
  const inner = async () => new Response("{}");
  assert.equal(localFilesOnlyFetch("https://osionos.example", inner), inner);
  assert.equal(localFilesOnlyFetch("", inner), inner);
});

test("the launcher's AI guess and its settings are served by main (ADR 0114 LS34)", () => {
  assert.equal(servedLocally("POST", "/api/ai/local/guess"), true);
  assert.equal(servedLocally("GET", "/api/ai/local/guess/settings"), true);
  assert.equal(servedLocally("PUT", "/api/ai/local/guess/settings"), true);
  assert.equal(servedLocally("GET", "/api/ai/local/guess"), false);
});

test("ASAP Local serves the userspace marketplace routes only (AO13, AO23)", () => {
  const ID = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
  assert.equal(servedLocally("GET", "/api/marketplace/apps"), true);
  assert.equal(servedLocally("POST", "/api/marketplace/apps"), true);
  assert.equal(servedLocally("GET", `/api/marketplace/apps/${ID}`), true);
  assert.equal(servedLocally("PATCH", `/api/marketplace/apps/${ID}`), true);
  assert.equal(servedLocally("DELETE", `/api/marketplace/apps/${ID}`), true);
  assert.equal(servedLocally("GET", "/api/marketplace/installed"), true);
  assert.equal(servedLocally("POST", "/api/marketplace/installed"), true);
  assert.equal(servedLocally("POST", "/api/marketplace/publish"), false);
  assert.equal(servedLocally("GET", "/api/marketplace/header-template"), false);
  assert.equal(servedLocally("GET", "/api/marketplace/workspaces/w1/apps"), false);
  assert.equal(servedLocally("GET", "/api/marketplace/apps/a/b"), false);
});

test("the Second Brain's graph is read from the workspace folders, by the bridge's two routes", () => {
  assert.equal(servedLocally("GET", "/api/graph/pages"), true);
  assert.equal(servedLocally("GET", "/api/graph/data"), true);
  assert.equal(servedLocally("POST", "/api/graph/pages"), false);
  assert.equal(servedLocally("GET", "/api/graph/neighbors"), false);
});
