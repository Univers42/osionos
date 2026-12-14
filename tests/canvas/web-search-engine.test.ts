/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   web-search-engine.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { test } from "node:test";
import "./support/memory-local-storage.ts";

import { allowSearchTemplate, chooseSearchEngine, chosenSearchEngine, currentWebSearch } from "../../src/shared/lib/webTab/searchEngineChoice.ts";
import { createSearchAllowance } from "../../src/shared/lib/webTab/searchAllowance.ts";
import { SEARCH_ENGINES, isFixedSearchEngine, searchEngineHost, webSearchOffer } from "../../src/shared/lib/webTab/searchEngines.ts";
import { DEFAULT_SEARCH_TEMPLATE, isSearchTemplate } from "../../src/shared/lib/webTab/searchTemplate.ts";

function memoryStorage() {
  const items = new Map<string, string>();
  return { items, getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => { items.set(key, value); } };
}

const CUSTOM = "https://search.example.org/find?q={query}";

test("the five fixed engines are listed in order, DuckDuckGo first and the default", () => {
  assert.deepEqual(SEARCH_ENGINES.map((engine) => engine.template), [
    "https://duckduckgo.com/?q={query}",
    "https://www.google.com/search?q={query}",
    "https://www.bing.com/search?q={query}",
    "https://search.brave.com/search?q={query}",
    "https://www.startpage.com/sp/search?query={query}",
  ]);
  assert.equal(SEARCH_ENGINES[0]?.template, DEFAULT_SEARCH_TEMPLATE);
  assert.ok(SEARCH_ENGINES.every((engine) => isSearchTemplate(engine.template)));
});

test("an engine is named by its host", () => {
  assert.equal(searchEngineHost(DEFAULT_SEARCH_TEMPLATE), "duckduckgo.com");
  assert.equal(searchEngineHost("https://www.google.com/search?q={query}"), "google.com");
  assert.equal(searchEngineHost(CUSTOM), "search.example.org");
});

test("only the five fixed templates count as fixed engines", () => {
  assert.ok(isFixedSearchEngine("https://search.brave.com/search?q={query}"));
  assert.equal(isFixedSearchEngine(CUSTOM), false);
});

test("BD9: a fixed engine never asks to be allowed", () => {
  const offer = webSearchOffer("https://www.bing.com/search?q={query}", () => false);
  assert.deepEqual(offer, { template: "https://www.bing.com/search?q={query}", host: "bing.com", needsAllow: false });
});

test("BD9: a custom template asks once, until this device allowed that exact template", () => {
  const allowance = createSearchAllowance(memoryStorage(), "allow");
  assert.equal(webSearchOffer(CUSTOM, allowance.isAllowed).needsAllow, true);
  allowance.allow(CUSTOM);
  assert.equal(webSearchOffer(CUSTOM, allowance.isAllowed).needsAllow, false);
  assert.equal(webSearchOffer("https://search.example.org/other?q={query}", allowance.isAllowed).needsAllow, true);
});

test("BD9: an unusable template offers the default engine instead", () => {
  const offer = webSearchOffer("http://127.0.0.1/?q={query}", () => true);
  assert.equal(offer.template, DEFAULT_SEARCH_TEMPLATE);
  assert.equal(offer.needsAllow, false);
});

test("the allowance is kept in the storage it was given, and survives a new reader", () => {
  const storage = memoryStorage();
  createSearchAllowance(storage, "allow").allow(CUSTOM);
  assert.ok(createSearchAllowance(storage, "allow").isAllowed(CUSTOM));
  assert.equal(createSearchAllowance(storage, "other").isAllowed(CUSTOM), false);
});

test("an allowance with no storage, or a broken stored value, allows nothing and does not throw", () => {
  const none = createSearchAllowance(null, "allow");
  none.allow(CUSTOM);
  assert.equal(none.isAllowed(CUSTOM), false);
  const storage = memoryStorage();
  storage.items.set("allow", "{not json");
  assert.equal(createSearchAllowance(storage, "allow").isAllowed(CUSTOM), false);
});

test("the chosen engine is the default until a usable one is chosen, and an unusable choice falls back", () => {
  chooseSearchEngine(undefined);
  assert.equal(chosenSearchEngine(), DEFAULT_SEARCH_TEMPLATE);
  chooseSearchEngine("https://www.bing.com/search?q={query}");
  assert.equal(currentWebSearch().host, "bing.com");
  chooseSearchEngine("javascript:alert(1)//{query}");
  assert.equal(chosenSearchEngine(), DEFAULT_SEARCH_TEMPLATE);
});

test("BD9: a chosen custom engine is offered for allowing until this device allows it", () => {
  chooseSearchEngine(CUSTOM);
  assert.deepEqual(currentWebSearch(), { template: CUSTOM, host: "search.example.org", needsAllow: true });
  allowSearchTemplate(CUSTOM);
  assert.equal(currentWebSearch().needsAllow, false);
  chooseSearchEngine(undefined);
});

test("an engine one account chose is not offered to the next account signed in on this page", () => {
  const signedIn = (userId: string) => ({ userId, privateWorkspaces: [], sharedWorkspaces: [] });
  let session: ReturnType<typeof signedIn> | null = signedIn("user-a");
  const before = Reflect.get(globalThis, "__playgroundUserStore");
  Reflect.set(globalThis, "__playgroundUserStore", { getState: () => ({ activeSession: () => session }), subscribe: () => () => undefined });
  try {
    chooseSearchEngine("https://www.bing.com/search?q={query}");
    assert.equal(currentWebSearch().host, "bing.com");
    session = signedIn("user-b");
    assert.equal(chosenSearchEngine(), DEFAULT_SEARCH_TEMPLATE);
    assert.equal(currentWebSearch().template, DEFAULT_SEARCH_TEMPLATE);
    session = null;
    assert.equal(chosenSearchEngine(), DEFAULT_SEARCH_TEMPLATE);
    session = signedIn("user-b");
    chooseSearchEngine("https://www.bing.com/search?q={query}", "user-a");
    assert.equal(chosenSearchEngine(), DEFAULT_SEARCH_TEMPLATE, "a load for user-a that ends after the switch");
  } finally {
    chooseSearchEngine(undefined);
    Reflect.set(globalThis, "__playgroundUserStore", before);
  }
});
