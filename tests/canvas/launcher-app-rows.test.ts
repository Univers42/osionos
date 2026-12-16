// The launcher's app rows (Apps OS): "open <name>" for the owner's own apps and the installed
// ones, and the list they are read from without holding the launcher's other rows back.
import assert from "node:assert/strict";
import test from "node:test";

import type { PageEntry } from "@/entities/page";
import { createOwnedApps } from "@/features/marketplace/model/ownedApps";
import { appRows } from "@/widgets/top-bar/model/launcher/appRows";

const prop = (key: string, value: unknown) => ({ key, label: key, type: "text", value });
const custom = (id: string, title: string) => ({ _id: id, title, properties: [prop("custom", true), prop("launchUrl", "https://crm.example/")] }) as unknown as PageEntry;
const published = (id: string) => ({ _id: id, title: "Public", properties: [prop("published", true)] }) as unknown as PageEntry;
const turn = () => new Promise((resolve) => setImmediate(resolve));

test("each app is one row named Open <title>, found by its host, that opens by id", () => {
  const opened: string[] = [];
  const rows = appRows({
    owned: [{ id: "a1", title: "CRM", host: "192.168.1.5:3000" }],
    installed: [{ identifier: "acme.wiki", title: "Wiki" }],
    openOwned: (id) => opened.push(`owned ${id}`),
    openInstalled: (identifier) => opened.push(`installed ${identifier}`),
  });
  assert.deepEqual(rows.map((row) => [row.id, row.label, row.group]), [["apps.open.a1", "Open CRM", "Apps"], ["apps.open.acme.wiki", "Open Wiki", "Apps"]]);
  assert.ok(rows[0].keywords?.includes("192.168.1.5:3000"));
  for (const row of rows) row.run();
  assert.deepEqual(opened, ["owned a1", "installed acme.wiki"]);
  assert.deepEqual(appRows({ owned: [], installed: [], openOwned: () => undefined, openInstalled: () => undefined }), []);
});

test("the owner's apps are waited for once, then read as last listed while a fresh list is fetched", async () => {
  let asked = 0;
  let catalogue = [custom("a1", "CRM"), published("p1")];
  const owned = createOwnedApps({ list: async () => { asked += 1; return catalogue; }, owner: () => "u1" });
  assert.deepEqual((await owned.read()).map((app) => app._id), ["a1"], "only the owner's own apps, and the first read waits");
  assert.equal(asked, 1);
  catalogue = [custom("a1", "CRM"), custom("a2", "NAS")];
  assert.deepEqual((await owned.read()).map((app) => app._id), ["a1"], "the second read does not wait");
  await turn();
  assert.equal(asked, 2);
  assert.deepEqual((await owned.read()).map((app) => app._id), ["a1", "a2"], "and the read after it has the fresh list");
});

test("readers at the same moment share one request, and a failed listing reads as none", async () => {
  let asked = 0;
  let fails = false;
  const owned = createOwnedApps({ list: async () => { asked += 1; if (fails) throw new Error("offline"); return [custom("a1", "CRM")]; }, owner: () => "u1" });
  const [first, second] = await Promise.all([owned.read(), owned.read()]);
  assert.deepEqual([first.length, second.length, asked], [1, 1, 1]);
  fails = true;
  const offline = createOwnedApps({ list: async () => { throw new Error("offline"); }, owner: () => "u1" });
  assert.deepEqual(await offline.read(), []);
  await owned.read();
  await turn();
  assert.deepEqual((await owned.read()).map((app) => app._id), ["a1"], "a failed refresh keeps the list that was there");
});

test("another account never reads the list of the one before it", async () => {
  let who: string | null = "u1";
  const lists: Record<string, PageEntry[]> = { u1: [custom("a1", "CRM")], u2: [custom("b1", "Books")] };
  const owned = createOwnedApps({ list: async () => lists[who ?? ""] ?? [], owner: () => who });
  assert.deepEqual((await owned.read()).map((app) => app._id), ["a1"]);
  who = "u2";
  assert.deepEqual((await owned.read()).map((app) => app._id), ["b1"], "the switch waits for its own list");
  who = null;
  assert.deepEqual(await owned.read(), []);
});

test("a list the marketplace already fetched is not fetched again to open the launcher", async () => {
  let asked = 0;
  const owned = createOwnedApps({ list: async () => { asked += 1; return []; }, owner: () => "u1" });
  owned.remember([custom("a1", "CRM"), published("p1")]);
  assert.deepEqual((await owned.read()).map((app) => app._id), ["a1"]);
  await turn();
  assert.equal(asked, 1, "one refresh in the background, none awaited");
});
