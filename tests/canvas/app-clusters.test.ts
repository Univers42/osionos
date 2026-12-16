/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   app-clusters.test.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import type { PageEntry } from "../../src/entities/page/index.ts";
import { appMonogram, clusterApps, desktopRows, tileColumns } from "../../src/features/marketplace/model/appClusters.ts";

const prop = (key: string, value: unknown) => ({ key, label: key, type: "text", value });
const app = (id: string, title: string, fields: Record<string, unknown>) =>
  ({ _id: id, title, properties: Object.entries(fields).map(([key, value]) => prop(key, value)) }) as unknown as PageEntry;
const ids = (list: PageEntry[]) => list.map((entry) => entry._id);
const CATALOGUE = [
  app("own", "Home Router", { custom: true, launchUrl: "http://192.168.1.1/", launchKind: "external" }),
  app("draft", "Sketch", { identifier: "acme.sketch", company: "Acme", published: false }),
  app("kept", "Ledger", { identifier: "acme.ledger", company: "Acme", shortDescription: "Books and INVOICES", published: true, launchKind: "external", launchUrl: "https://ledger.example/" }),
  app("new", "Atlas", { identifier: "globe.atlas", company: "Globe", shortDescription: "Maps", published: true, launchKind: "external", launchUrl: "https://atlas.example/" }),
  app("nowhere", "Ghost", { identifier: "acme.ghost", company: "Acme", published: true, launchKind: "embed", launchUrl: "ftp://ghost.example/" }),
];
const HAS_LEDGER = (identifier: string) => identifier === "acme.ledger";

test("every app lands on one shelf, in the catalogue's order, and a public app with nowhere to open is left out", () => {
  const shelves = clusterApps(CATALOGUE, "", HAS_LEDGER);
  assert.deepEqual([ids(shelves.mine), ids(shelves.drafts), ids(shelves.installed), ids(shelves.recommended)], [["own"], ["draft"], ["kept"], ["new"]]);
});

test("a search reads the title, the company and the description, whatever the case", () => {
  const found = (query: string) => { const shelves = clusterApps(CATALOGUE, query, HAS_LEDGER); return [...ids(shelves.mine), ...ids(shelves.drafts), ...ids(shelves.installed), ...ids(shelves.recommended)]; };
  assert.deepEqual(found("  ROUTER "), ["own"]);
  assert.deepEqual(found("acme"), ["draft", "kept"]);
  assert.deepEqual(found("invoices"), ["kept"]);
  assert.deepEqual(found("zqxj"), []);
  // Each field is searched on its own: an end of the title never joins the start of the company.
  assert.deepEqual(found("ledgeracme"), []);
  assert.deepEqual(found("ledger\nacme"), []);
});

test("an install made after the first search moves the app, and a replaced row is read again", () => {
  assert.deepEqual(ids(clusterApps(CATALOGUE, "", () => false).recommended), ["kept", "new"]);
  assert.deepEqual(ids(clusterApps(CATALOGUE, "", HAS_LEDGER).installed), ["kept"]);
  const renamed = CATALOGUE.map((entry) => (entry._id === "new" ? app("new", "Compass", { identifier: "globe.atlas", company: "Globe", published: true, launchKind: "external", launchUrl: "https://atlas.example/" }) : entry));
  assert.deepEqual(ids(clusterApps(renamed, "compass", HAS_LEDGER).recommended), ["new"]);
  assert.deepEqual(ids(clusterApps(renamed, "atlas", HAS_LEDGER).recommended), []);
});

test("tiles fit by width, and a narrow pane still shows one column", () => {
  assert.deepEqual([tileColumns(1040, 104), tileColumns(519, 104), tileColumns(60, 104), tileColumns(0, 104)], [10, 4, 1, 1]);
});

test("shelves become a label and rows of tiles; an empty shelf leaves no row", () => {
  const rows = desktopRows([{ label: "Private", items: ["a", "b", "c"] }, { label: "Installed", items: [] }, { label: "Public", items: ["d"] }], 2);
  assert.deepEqual(rows, [
    { kind: "label", label: "Private", count: 3 },
    { kind: "tiles", label: "Private", items: ["a", "b"] },
    { kind: "tiles", label: "Private", items: ["c"] },
    { kind: "label", label: "Public", count: 1 },
    { kind: "tiles", label: "Public", items: ["d"] },
  ]);
  assert.deepEqual(desktopRows([], 4), []);
  // A column count that is not a whole positive number never loops forever.
  assert.equal(desktopRows([{ label: "x", items: ["a", "b"] }], 0).length, 3);
  assert.equal(desktopRows([{ label: "x", items: ["a", "b"] }], 2.7).length, 2);
});

test("10 000 apps are cut into rows in well under a frame", () => {
  const items = Array.from({ length: 10_000 }, (_, index) => index);
  let best = Infinity;
  for (let pass = 0; pass < 5; pass += 1) {
    const start = performance.now();
    desktopRows([{ label: "Public", items }], 8);
    best = Math.min(best, performance.now() - start);
  }
  // Caveat: wall-clock; the fastest of five passes, against a budget 20 times the measured cost.
  assert.ok(best < 5, `took ${best.toFixed(2)} ms`);
});

test("an app with no icon gets its first letter and a tint that never moves", () => {
  assert.deepEqual(appMonogram("  home router", 8), appMonogram("  home router", 8));
  assert.equal(appMonogram("  home router", 8).letter, "H");
  assert.equal(appMonogram("🚀 élan", 8).letter, "É");
  assert.equal(appMonogram("42 intra", 8).letter, "4");
  assert.equal(appMonogram("", 8).letter, "?");
  for (const title of ["a", "Grafana", "NAS", "路由器", ""]) assert.ok(appMonogram(title, 8).tint >= 0 && appMonogram(title, 8).tint < 8);
  assert.equal(appMonogram("x", 0).tint, 0);
  // Different titles spread over the tints instead of piling on one.
  assert.ok(new Set(Array.from({ length: 200 }, (_, index) => appMonogram(`App ${index}`, 8).tint)).size >= 6);
});
