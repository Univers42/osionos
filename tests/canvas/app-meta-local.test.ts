/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   app-meta-local.test.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026-12-15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026-12-15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The api client decides the edition from Vite's env, which node does not have, so this file
// re-exports the real client with IS_LOCAL_FILES_EDITION forced on (a local export shadows `export *`).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

import type { PageEntry } from "../../src/entities/page/index.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const resolved = nextResolve(specifier, context);
    if (!resolved.url.endsWith("/src/shared/api/client.ts")) return resolved;
    const code = `export * from ${JSON.stringify(`${resolved.url}?real`)}; export const IS_LOCAL_FILES_EDITION = true;`;
    return { url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true };
  },
});

const { readAppMeta } = await import("../../src/features/marketplace/model/appMeta.ts");
const { customAppDraft, customAppLink } = await import("../../src/features/marketplace/model/customApp.ts");

const prop = (key: string, value: unknown) => ({ key, label: key, type: "text", value });
const app = (properties: ReturnType<typeof prop>[]) => ({ _id: "a", title: "Router", properties }) as unknown as PageEntry;

test("the files edition honours localOnly: loopback reads with its class and the link opens (AO15)", () => {
  const record = app([prop("custom", true), prop("launchUrl", "http://localhost:3000"), prop("localOnly", true)]);
  const meta = readAppMeta(record);
  assert.equal(meta.localOnly, true);
  assert.equal(meta.endpoints.length, 1);
  assert.equal(meta.endpoints[0].network, "loopback");
  assert.equal(customAppLink(record)?.href, "http://localhost:3000/");
  assert.equal(customAppDraft("x", "http://127.0.0.1:8080").ok, true);
});

test("the edition alone is not enough: without localOnly the loopback record stays refused (AO15)", () => {
  const record = app([prop("custom", true), prop("launchUrl", "http://localhost:3000")]);
  assert.deepEqual(readAppMeta(record).endpoints, []);
  assert.equal(customAppLink(record), null);
});

test("the app editor rules on an address the way the Add app sheet does, so an app on this computer stays editable", async () => {
  const { checkAppAddress } = await import("../../src/features/marketplace/model/customApp.ts");
  // What ASAP Local 0.6.99 refused on Save with "That address points at this device or at no device."
  for (const address of ["http://127.0.0.1:4877/", "http://localhost:3000/", "http://[::1]:8080/"]) assert.equal(checkAppAddress(address).ok, true, address);
  assert.equal(checkAppAddress("http://0.0.0.0/").ok, false, "no device at all is refused in every edition");
  assert.equal(checkAppAddress("http://127.0.0.1:4877/", false).ok, false, "the web build stores no address on this device");
  const editor = readFileSync(new URL("../../src/features/marketplace/ui/MarketplaceAppEditor.tsx", import.meta.url), "utf8");
  assert.match(editor, /checkAppAddress\(f\.launchUrl\)/);
  assert.doesNotMatch(editor, /normalizeAppAddress/, "the editor carries no address rule of its own");
});
