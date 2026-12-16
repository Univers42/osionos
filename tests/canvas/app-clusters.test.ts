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

import { appMonogram, desktopRows, tileColumns } from "../../src/features/marketplace/model/appClusters.ts";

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
