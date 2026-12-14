/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-site-history.test.ts                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Visited sites in the launcher (ADR 0114 LS11, LS14, LS15): rows and gray text name the host
// and path, never the title alone; one snapshot per open, appends per visit, and a clear that
// leaves the next open empty.

import assert from "node:assert/strict";
import test from "node:test";

import { rankRootRows } from "../../src/widgets/top-bar/model/launcher/rootRows.ts";

import {
  createSiteHistory,
  siteEntries,
  siteRanking,
  siteRows,
  siteText,
  withVisit,
  type SiteHistoryBridge,
  type SiteVisit,
} from "../../src/widgets/top-bar/model/launcher/siteHistory.ts";

const visit = (url: string, title = "", frecency = 1): SiteVisit => ({ url, title, frecency });

test("LS11: the shown text is host[:port]/path, the root without its slash", () => {
  assert.equal(siteText("https://github.com/"), "github.com");
  assert.equal(siteText("https://github.com/osionos/app"), "github.com/osionos/app");
  assert.equal(siteText("http://localhost:8080/a"), "localhost:8080/a");
  assert.equal(siteText("app://osionos/"), null);
  assert.equal(siteText("not a url"), null);
});

test("LS11: a row's title is the host and path; the page title is only the secondary line", () => {
  const opened: string[] = [];
  const [row] = siteRows([visit("https://bank.example/login", "Your Bank — Sign in")], (url) => opened.push(url));
  assert.equal(row.kind, "site");
  assert.equal(row.title, "bank.example/login");
  assert.equal(row.subtitle, "Your Bank — Sign in");
  row.run();
  assert.deepEqual(opened, ["https://bank.example/login"]);
});

test("LS11: gray text candidates are host+path, plus the host without www.", () => {
  const entries = siteEntries([visit("https://www.example.com/docs", "Docs", 5)]);
  assert.deepEqual(entries.map((entry) => entry.text), ["www.example.com/docs", "example.com/docs"]);
  assert.equal(entries.every((entry) => entry.frecency === 5), true);
  assert.equal(entries.some((entry) => entry.text.includes("Docs")), false, "the title never completes");
});

test("LS14: an append replaces the same url and keeps the list immutable", () => {
  const before = [visit("https://a.example/", "A", 1)];
  const after = withVisit(before, visit("https://a.example/", "A2", 9));
  assert.notEqual(after, before);
  assert.deepEqual(after, [visit("https://a.example/", "A2", 9)]);
  assert.equal(withVisit(after, visit("https://b.example/")).length, 2);
});

function fakeBridge(stored: SiteVisit[]) {
  const calls = { snapshot: 0 };
  const listeners = new Set<(entry: SiteVisit) => void>();
  const bridge: SiteHistoryBridge = {
    snapshot: async () => { calls.snapshot += 1; return [...stored]; },
    onVisit: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    clear: async () => { stored.length = 0; },
    user: async () => true,
    forget: async () => undefined,
  };
  return { bridge, calls, emit: (entry: SiteVisit) => listeners.forEach((listener) => listener(entry)) };
}

test("LS14: one snapshot per open, appends while open, nothing after close", async () => {
  const fake = fakeBridge([visit("https://a.example/")]);
  const history = createSiteHistory(fake.bridge);
  const seen: SiteVisit[][] = [];
  const close = await history.open((visits) => seen.push(visits));
  fake.emit(visit("https://b.example/"));
  close();
  fake.emit(visit("https://c.example/"));
  assert.equal(fake.calls.snapshot, 1);
  assert.deepEqual(seen.map((visits) => visits.length), [1, 2]);
});

test("LS15: after Clear browsing history the next open shows none", async () => {
  const fake = fakeBridge([visit("https://a.example/"), visit("https://b.example/")]);
  const history = createSiteHistory(fake.bridge);
  let shown: SiteVisit[] = [];
  (await history.open((visits) => { shown = visits; }))();
  assert.equal(shown.length, 2);
  await history.clear();
  (await history.open((visits) => { shown = visits; }))();
  assert.deepEqual(shown, []);
  assert.deepEqual(siteRows(shown, () => undefined), []);
});

test("LS14: no bridge (web, remote profile) means no history at all", async () => {
  const history = createSiteHistory(null);
  let shown: SiteVisit[] | null = null;
  (await history.open((visits) => { shown = visits; }))();
  assert.deepEqual(shown, []);
  await history.clear();
});

test("LS12: a picked site never reaches the launcher's localStorage frecency", async () => {
  const { remembersPick } = await import("../../src/widgets/top-bar/model/launcher/rootRows.ts");
  assert.equal(remembersPick("site"), false);
  assert.equal(remembersPick("page"), true);
  assert.equal(remembersPick("answer"), false);
});

test("root search ranks visited sites by main's frecency, joined to the launcher's own table", () => {
  const now = Date.now();
  const visits = [visit("app://x/", "", now), visit("https://pyramid.example/", "", now - 9e9), visit("https://python.org/doc", "Python docs", now - 1e3)];
  const ranking = siteRanking(visits, () => undefined, new Map([["page:p1", now - 1]]));
  const rows = rankRootRows({ indexes: [ranking.index], term: "py", resolvePage: () => undefined, frecency: ranking.frecency });
  assert.deepEqual(rows.map((row) => row.title), ["python.org/doc", "pyramid.example"]);
  assert.equal(ranking.frecency.get("page:p1"), now - 1, "the launcher's own entries stay");
  assert.equal(ranking.frecency.get("action:https://python.org/doc"), now - 1e3, "a dropped visit does not shift the others");
  assert.equal(siteRanking([], () => undefined, undefined).frecency.size, 0);
});
