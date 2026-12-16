/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   apps-desktop.bench.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { PageEntry } from "../../src/entities/page/index.ts";
import { clusterApps, desktopRows } from "../../src/features/marketplace/model/appClusters.ts";
import { defineBench } from "./harness.ts";

// One keystroke in the Apps desktop's search (asap#278): every app is put on its shelf again and
// the shelves are cut into rows. The grid draws only the rows on screen, so this pass over the
// whole catalogue is the part of the interaction that grows with it.
//
// Fixture: a seeded catalogue shaped like the bridge's rows, 1 in 20 the owner's own address.
//
// Measured 2026-12-16 (Docker, this host under other load, median / p95). Before the per-row
// reading was kept, a keystroke read every record again: 14.7 / 25.0 ms for 1,000 apps and
// 113 / 118 ms for 10,000. After: 21 / 42 µs for 1,000; for 10,000, 357 / 634 µs with no search,
// 942 µs / 1.29 ms for one letter, 1.22 / 1.68 ms for a word, 934 µs / 1.22 ms for no match.
// The first pass over a new catalogue still reads every record: 147 / 202 ms for 10,000 (about
// 11 µs an app in a quieter run), which is what asap#289 bounds by paging the catalogue.
//
// Caveat: no React and no DOM, so the render of the rows on screen is not in these numbers; and
// descriptions are four words from a 24-word list, which makes a one-letter search match far
// more apps than a real catalogue would (the worst case on purpose).

const WORDS = [
  "notes", "mail", "calendar", "board", "sheets", "chat", "wiki", "tasks", "files", "photos", "music", "video",
  "router", "printer", "camera", "storage", "builds", "metrics", "logs", "tickets", "billing", "people", "maps", "forms",
];

/** A 32-bit seeded generator, so every run searches the same catalogue. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function catalogue(size: number): PageEntry[] {
  const random = seeded(7);
  const word = () => WORDS[Math.floor(random() * WORDS.length)];
  const prop = (key: string, value: unknown) => ({ key, label: key, type: "text", value });
  return Array.from({ length: size }, (_, index) => {
    const own = index % 20 === 0;
    return {
      _id: `app-${index}`,
      title: `${word()} ${word()} ${index}`,
      properties: [
        prop("identifier", `vendor-${index % 500}.app-${index}`),
        prop("company", `Vendor ${index % 500}`),
        prop("verified", index % 3 === 0),
        prop("website", `https://vendor-${index % 500}.example`),
        prop("shortDescription", `${word()} ${word()} ${word()} ${word()}`),
        prop("downloads", index * 7),
        prop("stars", 4),
        prop("ratingsCount", index % 900),
        prop("version", "1.2.3"),
        prop("publishedAt", "2026-11-01T00:00:00.000Z"),
        prop("categories", [word(), word()]),
        prop("resources", []),
        prop("preRelease", false),
        prop("published", !own),
        prop("launchKind", "external"),
        prop("launchUrl", `https://app-${index}.vendor-${index % 500}.example/start`),
        prop("custom", own),
      ],
    } as unknown as PageEntry;
  });
}

const COLUMNS = 8;
const INSTALLED = (identifier: string) => identifier.endsWith("0");
const SHELVES = [["Private", "mine"], ["Installed", "installed"], ["Public", "recommended"]] as const;

function keystroke(size: number, query: string, budgetNs: number) {
  return {
    name: `${size.toLocaleString("en")} apps, search "${query}"`,
    budgetNs,
    setup: () => {
      const apps = catalogue(size);
      // The first pass over a catalogue is its load, not a keystroke.
      clusterApps(apps, "", INSTALLED);
      return () => {
        const clusters = clusterApps(apps, query, INSTALLED);
        return desktopRows(SHELVES.map(([label, from]) => ({ label, items: clusters[from] })), COLUMNS);
      };
    },
  };
}

// Budget: the owner's rule is 20 ms from an interaction to its visible answer; the pass over the
// catalogue gets a quarter of it (3 times the worst p95 measured), the rest is React's render of
// one screen of rows and the frame. The first pass is a load, not an interaction: its budget is
// 3 times its measured median, there to catch a regression of that order.
const KEYSTROKE_BUDGET_NS = 5_000_000;
const FIRST_PASS_BUDGET_NS = 450_000_000;

export const bench = defineBench("apps-desktop", [
  keystroke(1_000, "", KEYSTROKE_BUDGET_NS),
  keystroke(10_000, "", KEYSTROKE_BUDGET_NS),
  keystroke(10_000, "m", KEYSTROKE_BUDGET_NS),
  keystroke(10_000, "router", KEYSTROKE_BUDGET_NS),
  keystroke(10_000, "zqxj", KEYSTROKE_BUDGET_NS),
  {
    // Fresh row objects each time, as a reload hands over; the shallow copies are in the number.
    name: "10,000 apps, first pass after the catalogue loads",
    budgetNs: FIRST_PASS_BUDGET_NS,
    setup: () => {
      const apps = catalogue(10_000);
      return () => clusterApps(apps.map((app) => ({ ...app })), "", INSTALLED);
    },
  },
]);
