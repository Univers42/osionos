/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   file-kinds.bench.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { CLASSIC_LAYER } from "../../src/shared/file-kinds/packs/classic.ts";
import { modernLayer } from "../../src/shared/file-kinds/packs/modern/layer.ts";
import { resolveFileIcon } from "../../src/shared/file-kinds/resolver.ts";
import { defineBench } from "./harness.ts";

// FI-20 (file-icons ruling 2026-12-15): 10 000 names resolve in < 20 ms. The budget is
// the ruling's contract, not 3× a baseline: the explorer is virtualised, so this is the
// cost of a full listing derive, paid once per tree change, never per scroll frame.
function names(count: number): { name: string; folder: boolean }[] {
  const pool = [
    "main.ts", "app.tsx", "index.js", "style.css", "data.json", "notes.md", "pic.png",
    "main.py", "lib.rs", "go.mod", "Dockerfile", "Makefile", ".env.local", "README.md",
    "query.sql", "clip.mp4", "pack.zip", "font.woff2", "doc.pdf", "mystery", "My notes",
    "Meeting 10.18", "file.unknownext", "page.omd", "main.d.ts", "app.test.ts",
  ];
  return Array.from({ length: count }, (_, i) => {
    const base = pool[i % pool.length] ?? "x";
    const dot = base.lastIndexOf(".");
    return { name: `${dot > 0 ? base.slice(0, dot) : base}-${i}${dot > 0 ? base.slice(dot) : ""}`, folder: i % 10 === 0 };
  });
}

export const bench = defineBench("file kinds", [
  {
    name: "resolveFileIcon: 10 000 names (Modern + Classic fallback)",
    budgetNs: 20_000_000,
    setup: () => {
      const layers = [modernLayer((kind) => `/assets/${kind}.svg`), CLASSIC_LAYER];
      const list = names(10_000);
      return () => {
        for (const { name, folder } of list) resolveFileIcon(layers, name, folder, false);
      };
    },
  },
  {
    name: "resolveFileIcon: 10 000 names (Classic only, the lucide baseline)",
    budgetNs: 20_000_000,
    setup: () => {
      const layers = [CLASSIC_LAYER];
      const list = names(10_000);
      return () => {
        for (const { name, folder } of list) resolveFileIcon(layers, name, folder, false);
      };
    },
  },
]);
