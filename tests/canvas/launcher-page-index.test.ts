/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-page-index.test.ts                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { test } from "node:test";

import type { PageEntry } from "../../src/entities/page/index.ts";
import { pageRankIndex } from "../../src/widgets/top-bar/model/launcher/pageRankIndex.ts";

const entry = (id: string, title: string, archivedAt?: string) => ({ _id: id, title, archivedAt }) as unknown as PageEntry;

test("LC13 the page index is memoised on the pages map reference", () => {
  const pages = { ws: [entry("a", "Alpha")] };
  const first = pageRankIndex(pages, "ws");
  assert.equal(pageRankIndex(pages, "ws"), first);
  const edited = { ...pages, ws: [entry("a", "Alpha"), entry("b", "Beta")] };
  const rebuilt = pageRankIndex(edited, "ws");
  assert.notEqual(rebuilt, first);
  assert.equal(rebuilt.entries.length, 2);
});

test("LC13 a workspace switch over the same map rebuilds", () => {
  const pages = { ws: [entry("a", "Alpha")], other: [entry("o", "Omega")] };
  assert.equal(pageRankIndex(pages, "ws").entries[0]?.item.id, "a");
  assert.equal(pageRankIndex(pages, "other").entries[0]?.item.id, "o");
});

test("archived pages are left out and an empty title reads Untitled", () => {
  const index = pageRankIndex({ ws: [entry("a", "", undefined), entry("z", "Gone", "2026-12-01")] }, "ws");
  assert.deepEqual(index.entries.map((e) => [e.item.id, e.item.title, e.item.kind]), [["a", "Untitled", "page"]]);
  assert.equal(pageRankIndex({}, "missing").entries.length, 0);
});
