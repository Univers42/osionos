/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   welcome-starters.test.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A workspace with no recents shows the starter kits where the recents would be,
// so a new user's welcome is never half empty; once a page was visited, Recent
// takes the place back and the kits are gone. Rendering reads each store's initial
// state (zustand's server snapshot), so the with-recents side is proven on the model.

import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import "./support/memory-local-storage.ts";

import type { PageEntry } from "@/entities/page";

const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const { usePageStore } = await import("@/store/usePageStore");
const { derivePageState } = await import("@/store/pageStore.helpers");
const { useProfessionStore } = await import("@/features/professions/model/useProfessionStore");
const { STARTER_KITS } = await import("@/features/workspace-onboarding/model/starterKits");
const { INTENT_CHOICES, starterCardsFor } = await import("@/features/workspace-onboarding/model/intentChoices");
const { seedWorkspaceWithIntent } = await import("@/features/workspace-onboarding/model/useWorkspaceOnboarding");
const { WelcomeRecents } = await import("@/widgets/workspace-grid/ui/WelcomeRecents");

// No signed-in user in canvas: the active workspace id reads as "".
const WORKSPACE = "";

function entry(id: string): PageEntry {
  return { _id: id, title: id, workspaceId: WORKSPACE, ownerId: "owner", visibility: "private", content: [] };
}

const render = (): string => renderToStaticMarkup(React.createElement(WelcomeRecents, { headingClass: "" }));

beforeEach(() => {
  usePageStore.setState({ ...derivePageState({ [WORKSPACE]: [entry("a")] }, usePageStore.getState()), activePage: null, recents: [] });
});

test("with zero recents the starter cards are every intent, each backed by a starter kit", () => {
  const cards = starterCardsFor(0);
  assert.ok(cards.length > 0);
  assert.deepEqual(cards.map((card) => card.key).sort(), Object.keys(STARTER_KITS).sort());
  for (const card of cards) {
    assert.ok(STARTER_KITS[card.key].pages.length > 0, `${card.key} seeds pages`);
    assert.ok(card.title && card.desc, `${card.key} has a title and one line`);
  }
});

test("with recents present there are no starter cards", () => {
  assert.deepEqual(starterCardsFor(1), []);
  assert.deepEqual(starterCardsFor(5), []);
});

test("the welcome's second column renders the kits as buttons when nothing was visited", () => {
  const html = render();
  assert.notEqual(html, "");
  for (const { title } of INTENT_CHOICES) assert.match(html, new RegExp(`<button[^>]*>.*?${title}`, "s"));
  assert.doesNotMatch(html, />Recent</);
});

test("a kit seeds its pages into the given workspace in order and opens the first", async () => {
  useProfessionStore.setState({ hydrate: async () => {}, profession: "engineer" as never, open: false } as never);
  const created: string[] = [];
  const opened: string[] = [];
  usePageStore.setState({
    addPage: (async (_ws: string, title: string) => { created.push(title); return entry(title); }) as never,
    openPage: ((page: { id: string }) => { opened.push(page.id); }) as never,
  });
  assert.equal(await seedWorkspaceWithIntent("school", WORKSPACE), true);
  assert.deepEqual(created, STARTER_KITS.school.pages.map((page) => page.title));
  assert.deepEqual(opened, [STARTER_KITS.school.pages[0].title]);
});

test("a kit whose pages all fail to save reports failure", async () => {
  usePageStore.setState({ addPage: (async () => null) as never });
  assert.equal(await seedWorkspaceWithIntent("work", WORKSPACE), false);
});
