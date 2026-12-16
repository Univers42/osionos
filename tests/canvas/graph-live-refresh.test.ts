/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   graph-live-refresh.test.ts                         :+:      :+:    :+:   */
/*                                                    :::     :::         */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  :::       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test, { mock } from "node:test";

import { PAGES_QUIET_MS, graphSignature, watchPagesQuiet } from "@/features/graph-studio";
import type { IngestDoc } from "@/features/graph-studio/model/toIngestDoc";

/**
 * The open graph follows the pages: it asks again once edits have stopped, and loads the
 * answer only when the graph it draws has changed.
 */

const node = (id: string, label: string, version = 1): IngestDoc["nodes"][number] => ({
  id, kind: "note", database_id: null, source: "osionos", label, group: null, weight: 1, version, has_note: true, icon: null,
});
const edge = (id: string, source: string, target: string): IngestDoc["edges"][number] => ({
  id, source, target, kind: "note_link", label: "", strength: 1, directed: true, record_id: null, child_first: false,
});
const doc = (nodes: IngestDoc["nodes"], edges: IngestDoc["edges"] = []): IngestDoc => ({ version: 1, nodes, edges });

test("the same graph has the same signature, whatever its pages' versions", () => {
  const before = doc([node("a", "Alpha", 1), node("b", "Beta", 1)], [edge("e", "a", "b")]);
  const typedIn = doc([node("a", "Alpha", 1765900000000), node("b", "Beta", 2)], [edge("e", "a", "b")]);
  assert.equal(graphSignature(before), graphSignature(typedIn));
});

test("a new page, a new link, a renamed page and a removed link each change the signature", () => {
  const base = doc([node("a", "Alpha"), node("b", "Beta")], [edge("e", "a", "b")]);
  const changes: Record<string, IngestDoc> = {
    "a new page": doc([...base.nodes, node("c", "Gamma")], base.edges),
    "a new link": doc(base.nodes, [...base.edges, edge("f", "b", "a")]),
    "a renamed page": doc([node("a", "Alpha two"), node("b", "Beta")], base.edges),
    "a removed link": doc(base.nodes, []),
    "a link turned round": doc(base.nodes, [edge("e", "b", "a")]),
  };
  for (const [what, changed] of Object.entries(changes)) {
    assert.notEqual(graphSignature(changed), graphSignature(base), what);
  }
});

test("where one field ends is part of the signature", () => {
  assert.notEqual(graphSignature(doc([node("ab", "c")])), graphSignature(doc([node("a", "bc")])));
});

test("the empty graph has a signature of its own", () => {
  assert.equal(graphSignature(doc([])), graphSignature(doc([])));
  assert.notEqual(graphSignature(doc([])), graphSignature(doc([node("a", "")])));
});

interface Store { pages: object; pageRevisions: object; activePage: string }

function fakeStore(): { subscribe(listener: (state: Store, previous: Store) => void): () => void; set(patch: Partial<Store>): void; listeners(): number } {
  let state: Store = { pages: {}, pageRevisions: {}, activePage: "a" };
  const heard = new Set<(state: Store, previous: Store) => void>();
  return {
    subscribe(listener) { heard.add(listener); return () => heard.delete(listener); },
    set(patch) { const previous = state; state = { ...state, ...patch }; for (const listener of heard) listener(state, previous); },
    listeners: () => heard.size,
  };
}

test("the graph asks again once, after the pages have been quiet for the whole delay", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const store = fakeStore();
    let asked = 0;
    const stop = watchPagesQuiet(store.subscribe, () => { asked += 1; });

    store.set({ pages: {} });
    mock.timers.tick(PAGES_QUIET_MS - 1);
    assert.equal(asked, 0, "asked before the pages went quiet");
    store.set({ pageRevisions: {} });
    mock.timers.tick(PAGES_QUIET_MS - 1);
    assert.equal(asked, 0, "an edit inside the delay did not start it again");
    mock.timers.tick(1);
    assert.equal(asked, 1);
    mock.timers.tick(PAGES_QUIET_MS * 4);
    assert.equal(asked, 1, "asked again with no edit");
    stop();
  } finally { mock.timers.reset(); }
});

test("a change that edits no page asks for nothing", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const store = fakeStore();
    let asked = 0;
    const stop = watchPagesQuiet(store.subscribe, () => { asked += 1; });
    store.set({ activePage: "b" });
    mock.timers.tick(PAGES_QUIET_MS * 2);
    assert.equal(asked, 0);
    stop();
  } finally { mock.timers.reset(); }
});

test("stopping drops the pending ask and the store's listener", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const store = fakeStore();
    let asked = 0;
    const stop = watchPagesQuiet(store.subscribe, () => { asked += 1; });
    store.set({ pages: {} });
    stop();
    mock.timers.tick(PAGES_QUIET_MS * 2);
    assert.equal(asked, 0);
    assert.equal(store.listeners(), 0);
  } finally { mock.timers.reset(); }
});
