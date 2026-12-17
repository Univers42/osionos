/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   private-from-program.test.ts                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026-12-17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026-12-17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// D1: main's Opens as… box keeps a program on public https (OR5) and offers a local address to
// Private apps instead. Main answers the page with its own reading of the address; the page adds
// it through the Add app path and opens it. An older desktop never answers `private`.
// The files edition is forced on as in app-meta-local.test.ts: only it keeps a local address.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

import type { PageEntry } from "../../src/entities/page/index.ts";
import type { CustomAppBody } from "../../src/features/marketplace/model/customApp.ts";
import type { SystemAppsBridge } from "../../src/features/marketplace/model/systemApps.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const resolved = nextResolve(specifier, context);
    if (!resolved.url.endsWith("/src/shared/api/client.ts")) return resolved;
    const code = `export * from ${JSON.stringify(`${resolved.url}?real`)}; export const IS_LOCAL_FILES_EDITION = true;`;
    return { url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true };
  },
});

const { privateAppOffer, useSystemAppsStore } = await import("../../src/features/marketplace/model/systemApps.ts");
const { chooseHowProgramOpens } = await import("../../src/widgets/apps-desktop/model/privateFromProgram.ts");

const OFFER = { ok: true, private: { name: "Slack", address: "http://localhost:3000/" } };
const prop = (key: string, value: unknown) => ({ key, label: key, type: "text", value });
const stored = (body: CustomAppBody) => ({ _id: "p1", title: body.title, properties: [prop("custom", true), prop("launchUrl", body.launchUrl), prop("localOnly", true)] }) as unknown as PageEntry;

function rig(answer: unknown, created: "ok" | "refused" = "ok") {
  const calls: unknown[][] = [];
  const systemApps = { chooseOpensAs: async (id: string) => { calls.push(["chooseOpensAs", id]); return answer; } } as unknown as SystemAppsBridge;
  const deps = {
    scope: { osionosDesktop: { systemApps } },
    create: async (body: CustomAppBody) => {
      calls.push(["create", body]);
      return created === "ok" ? { ok: true as const, app: stored(body) } : { ok: false as const, message: "The bridge said no." };
    },
    launch: (app: Pick<PageEntry, "_id" | "title">, href: string) => { calls.push(["launch", app._id, app.title, href]); },
  };
  return { calls, deps, added: () => calls.push(["added"]) };
}

test("main's offer is read only in its own shape: a name and an http(s) address", () => {
  assert.deepEqual(privateAppOffer(OFFER), { name: "Slack", address: "http://localhost:3000/" });
  for (const reply of [
    { ok: true, opensAs: { kind: "program" } },
    { ok: false, reason: "local" },
    { ok: true, private: { name: "", address: "http://localhost:3000/" } },
    { ok: true, private: { name: "Slack", address: "javascript:alert(1)" } },
    { ok: true, private: { name: "Slack", address: 3000 } },
    { ok: true, private: null },
    null,
  ]) assert.equal(privateAppOffer(reply), null, JSON.stringify(reply));
});

test("an offer adds the app to Private apps through the Add app path and opens it (D1)", async () => {
  const { calls, deps, added } = rig(OFFER);
  useSystemAppsStore.setState({ refusal: "stale" });
  assert.equal(await chooseHowProgramOpens("d1", added, deps), true);
  assert.deepEqual(calls, [
    ["chooseOpensAs", "d1"],
    ["create", { title: "Slack", custom: true, launchUrl: "http://localhost:3000/" }],
    ["added"],
    ["launch", "p1", "Slack", "http://localhost:3000/"],
  ]);
  assert.equal(useSystemAppsStore.getState().refusal, null);
});

test("an older desktop's answer adds nothing: it never answers private", async () => {
  const { calls, deps, added } = rig({ ok: true, opensAs: { kind: "web", origin: "https://slack.com", appId: "program-0123456789ab" } });
  assert.equal(await chooseHowProgramOpens("d1", added, deps), true);
  assert.deepEqual(calls, [["chooseOpensAs", "d1"]]);
  const closed = rig({ ok: false, reason: "cancelled" });
  assert.equal(await chooseHowProgramOpens("d1", closed.added, closed.deps), false);
  assert.deepEqual(closed.calls, [["chooseOpensAs", "d1"]]);
});

test("a refused add says why on the shelf and opens nothing", async () => {
  const { calls, deps, added } = rig(OFFER, "refused");
  assert.equal(await chooseHowProgramOpens("d1", added, deps), false);
  assert.deepEqual(calls.map(([name]) => name), ["chooseOpensAs", "create"]);
  assert.equal(useSystemAppsStore.getState().refusal, "The bridge said no.");
});
