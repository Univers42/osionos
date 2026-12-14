/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherCompletion.bench.ts                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { PageEntry } from "../../src/entities/page/index.ts";
import type { PaletteCommand } from "../../src/widgets/top-bar/model/commands.ts";
import { localCompletion, type CompletionSources } from "../../src/widgets/top-bar/model/launcher/completionIndex.ts";
import type { SiteVisit } from "../../src/widgets/top-bar/model/launcher/siteHistory.ts";
import { defineBench } from "./harness.ts";

// The launcher's local gray text (ADR 0114 LS8, LS9): one keystroke against the memoised prefix
// indexes, the first keystroke after an open (new frecency table and visit snapshot, so the
// picked and sites indexes rebuild) and after a pages change (every index rebuilds).
// Fixture (LS9): 10,000 pages, 400 commands, 5,000 visited sites, 300 frecency entries, all
// from a seeded generator so every run completes the same texts.
//
// Measured 2026-12-14 (ide-gate.sh bench, node in the gate container): keystroke p95 0.5-1.2 µs,
// after a re-render (new command list) p95 263 µs, after an open p95 6.85 ms, after a pages
// change p95 14.69 ms. One index rebuilt on every open measured p95 15.95 ms, hence the split. LS9's ceiling is 16 ms p95; the
// keystroke budget is tighter because a keystroke never rebuilds.
//
// Caveat: titles are words from a 40-word list, so far more entries share a short prefix than
// in a real workspace; the sort in the rebuild is the worst case on purpose. No React and no
// DOM: drawing the gray text is not in these numbers.

const WORDS = [
  "roadmap", "planning", "quarterly", "review", "notes", "meeting", "design", "budget", "sprint", "retro",
  "project", "launch", "draft", "ideas", "research", "hiring", "onboarding", "marketing", "sales", "report",
  "Q4", "2026", "API", "backend", "frontend", "mobile", "billing", "invoice", "customer", "feedback",
  "weekly", "daily", "journal", "reading", "list", "tasks", "bugs", "release", "docs", "wiki",
];
const HOSTS = ["github.com", "www.example.com", "docs.rs", "developer.mozilla.org", "news.ycombinator.com", "localhost:8080"];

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

const random = seeded(42);
const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
const words = (count: number, separator: string) => Array.from({ length: count }, () => pick(WORDS)).join(separator);
const day = Date.UTC(2026, 11, 1);

const PAGES = Array.from({ length: 10_000 }, (_, i) => ({ _id: `p${i}`, title: words(1 + Math.floor(random() * 4), " ") }) as unknown as PageEntry);
const COMMANDS = Array.from({ length: 400 }, (_, i) => ({ id: `c${i}`, label: words(2, " "), group: "General", run: () => undefined }) as PaletteCommand);
const VISITS: SiteVisit[] = Array.from({ length: 5_000 }, (_, i) => ({
  url: `https://${pick(HOSTS)}/${words(1 + Math.floor(random() * 3), "/")}/${i}`,
  title: words(3, " "),
  frecency: day + Math.floor(random() * 30 * 86_400_000),
}));
const frecencyTable = () => new Map(Array.from({ length: 300 }, (_, i) => [`page:p${i * 33}`, day + i * 60_000]));

const SOURCES: CompletionSources = { pages: { w1: PAGES }, workspaceId: "w1", commands: COMMANDS, visits: VISITS, frecency: frecencyTable() };
const KEYSTROKE_BUDGET_NS = 1_000_000;
const LS9_CEILING_NS = 16_000_000;

function keystroke(name: string, typed: string) {
  return { name, budgetNs: KEYSTROKE_BUDGET_NS, setup: () => () => localCompletion(SOURCES, typed) };
}

export const bench = defineBench("launcherCompletion", [
  keystroke("gray text over 15,400 sources: 1 character", "p"),
  keystroke("gray text over 15,400 sources: 3 characters", "pla"),
  keystroke("gray text over 15,400 sources: a site host", "github.com/ro"),
  keystroke("gray text over 15,400 sources: no match", "zqxj"),
  {
    name: "first keystroke after an open: new frecency + visit snapshot",
    budgetNs: LS9_CEILING_NS,
    setup: () => {
      // Equal tables and snapshots with different identities, as every open hands out.
      const opens = [0, 1].map(() => ({ frecency: frecencyTable(), visits: [...VISITS] }));
      let turn = 0;
      return () => localCompletion({ ...SOURCES, ...opens[turn++ & 1] }, "pla");
    },
  },
  {
    // The top bar hands out a new command list on every render, so this is any keystroke's cost.
    name: "keystroke after a re-render: new command list",
    budgetNs: LS9_CEILING_NS,
    setup: () => {
      const renders = [0, 1].map(() => ({ commands: [...COMMANDS] }));
      let turn = 0;
      return () => localCompletion({ ...SOURCES, ...renders[turn++ & 1] }, "pla");
    },
  },
  {
    name: "first keystroke after the pages change: rebuild every index",
    budgetNs: LS9_CEILING_NS,
    setup: () => {
      const opens = [0, 1].map(() => ({ pages: { w1: [...PAGES] }, frecency: frecencyTable(), visits: [...VISITS] }));
      let turn = 0;
      return () => localCompletion({ ...SOURCES, ...opens[turn++ & 1] }, "pla");
    },
  },
]);
