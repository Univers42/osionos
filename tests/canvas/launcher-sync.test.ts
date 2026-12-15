/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-sync.test.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// H5: the launcher prefs sync. The server copy joins the local one and local is never
// cleared (ruling HC41); an unavailable server changes nothing.

import assert from "node:assert/strict";
import test from "node:test";

import { saveLauncherPrefs, syncLauncherPrefs, type LauncherSyncPort } from "../../src/widgets/top-bar/model/launcher/launcherSync.ts";

const alias = (word: string) => ({ alias: word, commandId: "block.duplicate" });
const workflow = (id: string) => ({ id, name: "Flow", enabled: true, trigger: { type: "keyboard", combo: "", when: "always" }, actions: [{ type: "run_command", commandId: "block.duplicate" }] });

function fakePort(local: unknown, server: Record<string, unknown> | null | Error, automations: unknown[] = []) {
  const written: unknown[] = [];
  const patches: Record<string, unknown>[] = [];
  const notices: string[] = [];
  let custom = [...automations];
  const port: LauncherSyncPort = {
    readLocal: () => local,
    writeLocal: (prefs) => void written.push(prefs),
    fetchServer: () => (server instanceof Error ? Promise.reject(server) : Promise.resolve(server)),
    patchServer: (patch) => { patches.push(patch); return Promise.resolve(patch); },
    notify: (list) => void notices.push(...list),
    mergeAutomations: (raw) => {
      const known = new Set(custom.map((entry) => (entry as { id: string }).id));
      custom = [...custom, ...(Array.isArray(raw) ? raw : []).filter((entry) => !known.has(entry.id))];
    },
    localAutomations: () => custom,
  };
  return { port, written, patches, notices };
}

test("an unavailable server keeps the local copy and writes nothing", async () => {
  for (const server of [null, new Error("offline")]) {
    const fake = fakePort({ aliases: [alias("dup")], quicklinks: [] }, server);
    const prefs = await syncLauncherPrefs(fake.port);
    assert.deepEqual(prefs.aliases, [alias("dup")]);
    assert.equal(fake.written.length, 0);
    assert.equal(fake.patches.length, 0);
  }
});

test("the server copy joins the local one and the union goes back up", async () => {
  const fake = fakePort({ aliases: [alias("dup")], quicklinks: [] }, { aliases: [alias("cp")] });
  const prefs = await syncLauncherPrefs(fake.port);
  assert.deepEqual(prefs.aliases.map((entry) => entry.alias), ["dup", "cp"]);
  assert.deepEqual(fake.written, [prefs]);
  assert.deepEqual(fake.patches, [{ aliases: prefs.aliases }]);
});

test("equal copies send no patch", async () => {
  const fake = fakePort({ aliases: [alias("dup")], quicklinks: [] }, { aliases: [alias("dup")], quicklinks: [], automations: [] });
  await syncLauncherPrefs(fake.port);
  assert.equal(fake.patches.length, 0);
});

test("server workflows join this device's and local ones go up in the wire shape", async () => {
  const local = { ...workflow("a"), name: " ", extra: 1 };
  const fake = fakePort(null, { automations: [workflow("b")] }, [local]);
  await syncLauncherPrefs(fake.port);
  const sent = fake.patches[0]?.automations as Array<{ id: string; name: string }>;
  assert.deepEqual(sent.map((entry) => entry.id), ["a", "b"]);
  assert.equal(sent[0].name, "Shortcut");
  assert.equal("extra" in sent[0], false);
});

test("a malformed local entry is dropped with a notice, and save writes then patches", async () => {
  const fake = fakePort({ aliases: [{ alias: "two words", commandId: "x" }], quicklinks: [] }, null);
  await syncLauncherPrefs(fake.port);
  assert.equal(fake.notices.length, 1);
  const prefs = { aliases: [alias("dup")], quicklinks: [] };
  await saveLauncherPrefs(fake.port, prefs);
  assert.deepEqual(fake.written, [prefs]);
  assert.deepEqual(fake.patches, [{ aliases: prefs.aliases, quicklinks: [] }]);
});

// ADR 0114 LS13: visited sites stay on this machine; nothing about them reaches the account copy.
test("browsing history never rides the sync, even when a copy carries one", async () => {
  const visits = [{ url: "https://python.org/", title: "Python", frecency: 1 }];
  const fake = fakePort({ aliases: [alias("dup")], quicklinks: [], history: visits }, { aliases: [alias("cp")], history: visits }, [workflow("w1")]);
  const prefs = await syncLauncherPrefs(fake.port);
  await saveLauncherPrefs(fake.port, prefs);
  const sent = JSON.stringify({ patches: fake.patches, written: fake.written });
  assert.ok(fake.patches.length > 0, "the sync did send something");
  assert.doesNotMatch(sent, /history|python\.org|visit/i);
});
