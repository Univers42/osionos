/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   file-kinds-perf.test.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { CLASSIC_LAYER } from "../../src/shared/file-kinds/packs/classic.ts";
import { modernLayer } from "../../src/shared/file-kinds/packs/modern/layer.ts";
import { resolveFileIcon } from "../../src/shared/file-kinds/resolver.ts";

// FI-20: a folder of 10 000 files resolves from the same few dozen distinct icons.
// Caveat: this wall-clock assertion runs on a shared box (a neighbour gate inflates it);
// the authoritative p95 measurement is tests/bench/file-kinds.bench.ts, same 20 ms budget.
const BUDGET_MS = 20;

function tenThousandNames(): { name: string; folder: boolean }[] {
  const pool = [
    "main.ts", "app.tsx", "index.js", "style.css", "data.json", "notes.md", "pic.png",
    "main.py", "lib.rs", "go.mod", "Dockerfile", "Makefile", ".env.local", "README.md",
    "query.sql", "clip.mp4", "pack.zip", "font.woff2", "doc.pdf", "mystery", "My notes",
    "Meeting 10.18", "file.unknownext", "page.omd", "main.d.ts", "app.test.ts",
  ];
  return Array.from({ length: 10_000 }, (_, i) => {
    const base = pool[i % pool.length] ?? "x";
    const folder = i % 10 === 0;
    return { name: folder ? `dir-${i}` : `${base.replace(/(\.[^.]+)?$/, "")}-${i}${base.includes(".") ? base.slice(base.lastIndexOf(".")) : ""}`, folder };
  });
}

test("FI-20: 10 000 names resolve in under 20 ms", () => {
  const layers = [modernLayer((kind) => `/assets/${kind}.svg`), CLASSIC_LAYER];
  const names = tenThousandNames();
  // Warm-up: the first pass pays JIT and map-touch costs the steady state never pays.
  for (const { name, folder } of names) resolveFileIcon(layers, name, folder, false);
  // Caveat: wall-clock on a shared machine. The fastest of five passes is the cost of the code;
  // one pass alone also timed the runner's neighbours (32 ms on CI 2026-12-16, twice red).
  let elapsed = Infinity;
  for (let pass = 0; pass < 5; pass += 1) {
    const start = performance.now();
    for (const { name, folder } of names) resolveFileIcon(layers, name, folder, false);
    elapsed = Math.min(elapsed, performance.now() - start);
  }
  assert.ok(elapsed < BUDGET_MS, `10 000 resolutions took ${elapsed.toFixed(2)} ms (budget ${BUDGET_MS} ms)`);
});
