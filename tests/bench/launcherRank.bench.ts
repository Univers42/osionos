/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherRank.bench.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { buildRankIndex, rankItems, type RankItem } from "../../src/widgets/top-bar/model/launcher/rank.ts";
import { defineBench } from "./harness.ts";

// One launcher keystroke (ruling LC11-LC15): stage-1 filter over every page and command,
// the pre-rank cut at 200, the fzf-style aligner on the survivors, the final sort.
// Fixture: 5,000 pages + 400 commands from a seeded generator, so every run ranks the same
// titles. The index build runs once per pages-map change (LC13), not per keystroke.
//
// Measured 2026-12-05 (Docker, this host, median / p95): 1 character 354 / 565 µs,
// 3 characters 324 / 497 µs, 8 characters 423 / 445 µs, no match 133 / 137 µs, one typo
// 452 / 467 µs, empty query 303 / 510 µs; the index build 314 µs / 1.09 ms. The keystroke
// budget is the ruling's 4 ms, ~7x this host's worst p95, room for a 2-5x slower CI runner.
//
// Caveat: titles are words drawn from a 40-word list, so a 1-character query matches far
// more of them than a real workspace's titles would; that is the worst case on purpose. No
// React and no DOM: the list render is not in these numbers.

const WORDS = [
  "roadmap", "planning", "quarterly", "review", "notes", "meeting", "design", "budget", "sprint", "retro",
  "project", "launch", "draft", "ideas", "research", "hiring", "onboarding", "marketing", "sales", "report",
  "Q4", "2026", "API", "backend", "frontend", "mobile", "billing", "invoice", "customer", "feedback",
  "weekly", "daily", "journal", "reading", "list", "tasks", "bugs", "release", "docs", "wiki",
];

/** mulberry32: a 32-bit seeded generator, enough for a reproducible fixture. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function title(random: () => number): string {
  const count = 1 + Math.floor(random() * 4);
  return Array.from({ length: count }, () => WORDS[Math.floor(random() * WORDS.length)]).join(" ");
}

const random = seeded(42);
const PAGES: RankItem[] = Array.from({ length: 5_000 }, (_, i) => ({ kind: "page", id: `p${i}`, title: title(random) }));
const COMMANDS: RankItem[] = Array.from({ length: 400 }, (_, i) => ({
  kind: "command",
  id: `c${i}`,
  title: title(random),
  keywords: [WORDS[i % WORDS.length]],
  ...(i % 10 === 0 ? { aliases: [`a${i}`] } : {}),
}));
const FRECENCY = new Map(Array.from({ length: 300 }, (_, i) => [`page:p${i * 16}`, Date.UTC(2026, 11, 1) + i * 60_000]));

const KEYSTROKE_BUDGET_NS = 4_000_000;

function keystroke(name: string, query: string) {
  return {
    name,
    budgetNs: KEYSTROKE_BUDGET_NS,
    setup: () => {
      const sources = [buildRankIndex(PAGES), buildRankIndex(COMMANDS)];
      return () => rankItems(sources, query, { frecency: FRECENCY, limit: 50 });
    },
  };
}

export const bench = defineBench("launcherRank", [
  keystroke("rank 5,400 items: 1 character", "p"),
  keystroke("rank 5,400 items: 3 characters", "pla"),
  keystroke("rank 5,400 items: 8 characters", "quarterl"),
  keystroke("rank 5,400 items: no match", "zqxj"),
  keystroke("rank 5,400 items: one typo (dropped letter)", "rodmap"),
  keystroke("rank 5,400 items: empty query (frecent first)", ""),
  {
    name: "build the index: 5,000 pages + 400 commands",
    budgetNs: 10_000_000,
    setup: () => () => [buildRankIndex(PAGES), buildRankIndex(COMMANDS)],
  },
]);
