/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-search-engine-pref.test.ts                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0109 BD7/BD9: the web search engine is a launcher pref. A template that fails BD7 is
// refused with one line and the previous engine stays; the account copy wins a sync, and it
// travels in its own patch so a bridge without the key still saves aliases and quicklinks.
import assert from "node:assert/strict";
import test from "node:test";

import { mergeLauncherPrefs, normaliseLauncherPrefs } from "../../src/widgets/top-bar/model/launcher/launcherPrefs.ts";
import { saveLauncherPrefs, syncLauncherPrefs, type LauncherSyncPort } from "../../src/widgets/top-bar/model/launcher/launcherSync.ts";

const GOOGLE = "https://www.google.com/search?q={query}";
const CUSTOM = "https://search.example.org/find?q={query}";

function fakePort(local: unknown, server: Record<string, unknown> | null) {
  const written: unknown[] = [];
  const patches: Record<string, unknown>[] = [];
  const notices: string[] = [];
  const port: LauncherSyncPort = {
    readLocal: () => local,
    writeLocal: (prefs) => void written.push(prefs),
    fetchServer: () => Promise.resolve(server),
    patchServer: (patch) => { patches.push(patch); return Promise.resolve(patch); },
    notify: (list) => void notices.push(...list),
    mergeAutomations: () => undefined,
    localAutomations: () => [],
  };
  return { port, written, patches, notices };
}

test("a usable template is kept as the engine", () => {
  assert.equal(normaliseLauncherPrefs({ searchEngine: CUSTOM }).prefs.searchEngine, CUSTOM);
});

test("BD7: a template that is not https, lacks {query} or names a private host is refused with one line", () => {
  for (const bad of ["http://search.example.org/?q={query}", "https://search.example.org/", "https://192.168.1.4/?q={query}", "https://{query}.example.org/", 42]) {
    const { prefs, notices } = normaliseLauncherPrefs({ searchEngine: bad });
    assert.equal(prefs.searchEngine, undefined, String(bad));
    assert.deepEqual(notices, ["The web search engine was refused because it is not an https address with {query} in it."]);
  }
});

test("no stored engine adds no key, so older copies read as before", () => {
  assert.deepEqual(normaliseLauncherPrefs({ aliases: [], quicklinks: [] }).prefs, { aliases: [], quicklinks: [] });
});

test("the account's engine wins a merge; this device's stays when the account has none", () => {
  const empty = { aliases: [], quicklinks: [] };
  assert.equal(mergeLauncherPrefs({ ...empty, searchEngine: GOOGLE }, { ...empty, searchEngine: CUSTOM }).searchEngine, CUSTOM);
  assert.equal(mergeLauncherPrefs({ ...empty, searchEngine: GOOGLE }, empty).searchEngine, GOOGLE);
  assert.equal(mergeLauncherPrefs(empty, empty).searchEngine, undefined);
});

test("a refused account engine keeps this device's engine", async () => {
  const fake = fakePort({ searchEngine: GOOGLE }, { searchEngine: "http://bad.example/?q={query}" });
  const prefs = await syncLauncherPrefs(fake.port);
  assert.equal(prefs.searchEngine, GOOGLE);
  assert.equal(fake.notices.length, 1);
});

test("an engine the account lacks goes up in its own patch", async () => {
  const fake = fakePort({ searchEngine: GOOGLE }, { aliases: [], quicklinks: [] });
  await syncLauncherPrefs(fake.port);
  assert.deepEqual(fake.patches, [{ searchEngine: GOOGLE }]);
});

test("equal engines send no patch", async () => {
  const fake = fakePort({ searchEngine: CUSTOM }, { searchEngine: CUSTOM });
  await syncLauncherPrefs(fake.port);
  assert.deepEqual(fake.patches, []);
});

test("save writes locally, then patches the lists and the engine separately", async () => {
  const fake = fakePort(null, null);
  await saveLauncherPrefs(fake.port, { aliases: [], quicklinks: [], searchEngine: GOOGLE });
  assert.deepEqual(fake.written, [{ aliases: [], quicklinks: [], searchEngine: GOOGLE }]);
  assert.deepEqual(fake.patches, [{ aliases: [], quicklinks: [] }, { searchEngine: GOOGLE }]);
});

test("save with no engine sends only the lists, as before", async () => {
  const fake = fakePort(null, null);
  await saveLauncherPrefs(fake.port, { aliases: [], quicklinks: [] });
  assert.deepEqual(fake.patches, [{ aliases: [], quicklinks: [] }]);
});
