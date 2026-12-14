/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-fallbacks.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


import assert from "node:assert/strict";
import { test } from "node:test";

import { withFallbacks, type FallbackActions } from "../../src/widgets/top-bar/model/launcher/fallbacks.ts";
import type { PaletteResult } from "../../src/widgets/top-bar/model/search.ts";
import type { WebSearchOffer } from "../../src/shared/lib/webTab/searchEngines.ts";

const DUCK: WebSearchOffer = { template: "https://duckduckgo.com/?q={query}", host: "duckduckgo.com", needsAllow: false };

function recorder(offer: WebSearchOffer = DUCK) {
  const calls: string[] = [];
  const actions: FallbackActions = {
    open: () => calls.push("open"),
    ask: (text) => calls.push(`ask:${text}`),
    createPage: (title) => calls.push(`create:${title}`),
    copy: (text) => calls.push(`copy:${text}`),
    web: {
      offer: () => offer,
      search: (text) => calls.push(`web:${text}`),
      allow: (template) => calls.push(`allow:${template}`),
    },
  };
  return { calls, actions };
}

const page = (title: string): PaletteResult => ({ id: `p-${title}`, title, kind: "page", run: () => undefined });
const ids = (rows: PaletteResult[]) => rows.map((row) => row.id);
const MESSAGES_ON = { messages: true };
const MESSAGES_OFF = { messages: false };

test("an empty query gets no fallback rows", () => {
  const { actions } = recorder();
  assert.deepEqual(withFallbacks({ term: "  ", rows: [], pagesSettled: true, scope: MESSAGES_ON, actions }), []);
});

test("text gets Ask, then Search messages, then Create page, after the ranked rows (LC20)", () => {
  const { actions } = recorder();
  const rows = withFallbacks({ term: "roadmap", rows: [page("Roadmap")], pagesSettled: true, scope: MESSAGES_ON, actions });
  assert.deepEqual(ids(rows), ["p-Roadmap", "fallback:ask", "fallback:web", "fallback:messages", "fallback:create"]);
  assert.equal(rows[4]?.title, "Create page “roadmap”");
});

test("Search messages is offered only where '#' is a mode (PM3)", () => {
  const { actions } = recorder();
  const rows = withFallbacks({ term: "roadmap", rows: [], pagesSettled: true, scope: MESSAGES_OFF, actions });
  assert.deepEqual(ids(rows), ["fallback:ask", "fallback:web", "fallback:create"]);
});

test("Search messages refines the query to the '#' mode instead of running", () => {
  const { actions } = recorder();
  const rows = withFallbacks({ term: "roadmap", rows: [], pagesSettled: true, scope: MESSAGES_ON, actions });
  assert.equal(rows.find((row) => row.id === "fallback:messages")?.refine, "#roadmap");
});

test("Create page is never the first row, so Enter cannot create one by default", () => {
  const { actions } = recorder();
  for (const scope of [MESSAGES_ON, MESSAGES_OFF]) {
    const rows = withFallbacks({ term: "x", rows: [], pagesSettled: true, scope, actions });
    assert.notEqual(rows[0]?.id, "fallback:create");
  }
});

test("each fallback runs only its own action, and Ask only fills the composer (PM16)", () => {
  const { calls, actions } = recorder();
  const rows = withFallbacks({ term: " plan ", rows: [], pagesSettled: true, scope: MESSAGES_OFF, actions });
  assert.deepEqual(calls, []);
  rows.find((row) => row.id === "fallback:ask")?.run();
  assert.deepEqual(calls, ["ask:plan"]);
  rows.find((row) => row.id === "fallback:create")?.run();
  assert.deepEqual(calls, ["ask:plan", "create:plan"]);
});

test("the calculator row leads when no page title matches, and Enter copies it", () => {
  const { calls, actions } = recorder();
  const rows = withFallbacks({ term: "6 × 7", rows: [], pagesSettled: true, scope: MESSAGES_OFF, actions });
  assert.equal(rows[0]?.id, "calc");
  assert.equal(rows[0]?.title, "42");
  rows[0]?.run();
  assert.deepEqual(calls, ["copy:42"]);
});

test("a matching page title keeps Enter: the calculator row follows the pages (LC19)", () => {
  const { actions } = recorder();
  const rows = withFallbacks({ term: "2026-12-05", rows: [page("2026-12-05")], pagesSettled: true, scope: MESSAGES_OFF, actions });
  assert.deepEqual(ids(rows), ["p-2026-12-05", "calc", "fallback:ask", "fallback:web", "fallback:create"]);
});

test("while page results are on their way the calculator row does not take Enter", () => {
  const { actions } = recorder();
  const rows = withFallbacks({ term: "2026-12-05", rows: [], pagesSettled: false, scope: MESSAGES_OFF, actions });
  // The answer waits below the fallback rows, which stay one contiguous section.
  assert.deepEqual(ids(rows), ["fallback:ask", "fallback:web", "fallback:create", "calc"]);
});

test("no calculator row for a non-finite result", () => {
  const { actions } = recorder();
  const rows = withFallbacks({ term: "1/0", rows: [], pagesSettled: true, scope: MESSAGES_OFF, actions });
  assert.ok(!ids(rows).includes("calc"));
});

test("Search the web names the words and the engine's host, and runs only when chosen", () => {
  const { calls, actions } = recorder();
  const rows = withFallbacks({ term: " best tea ", rows: [], pagesSettled: true, scope: MESSAGES_OFF, actions });
  const web = rows.find((row) => row.id === "fallback:web");
  assert.equal(web?.title, "Search the web for “best tea”");
  assert.equal(web?.subtitle, "duckduckgo.com");
  assert.deepEqual(calls, []);
  web?.run();
  assert.deepEqual(calls, ["web:best tea"]);
});

test("BD8: a matching page keeps Enter; Search the web follows the page rows", () => {
  const { actions } = recorder();
  const rows = withFallbacks({ term: "roadmap", rows: [page("Roadmap")], pagesSettled: true, scope: MESSAGES_OFF, actions });
  assert.equal(rows[0]?.id, "p-Roadmap");
  assert.ok(ids(rows).indexOf("fallback:web") > 0);
});

test("BD8: with no local row Ask stays first and Search the web comes right after it", () => {
  const { actions } = recorder();
  const rows = withFallbacks({ term: "best tea", rows: [], pagesSettled: true, scope: MESSAGES_ON, actions });
  assert.deepEqual(ids(rows), ["fallback:ask", "fallback:web", "fallback:messages", "fallback:create"]);
});

test("BD9: a synced engine not seen here asks first, and Enter records the allowance instead of searching", () => {
  const custom: WebSearchOffer = { template: "https://search.example.org/?q={query}", host: "search.example.org", needsAllow: true };
  const { calls, actions } = recorder(custom);
  const rows = withFallbacks({ term: "best tea", rows: [], pagesSettled: true, scope: MESSAGES_OFF, actions });
  const web = rows.find((row) => row.id === "fallback:web");
  assert.equal(web?.title, "Search the web with search.example.org? Press Enter to allow");
  web?.run();
  assert.deepEqual(calls, [`allow:${custom.template}`]);
});
