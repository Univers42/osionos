/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-quicklinks.test.ts                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// H5 (ruling HC42): a quicklink template opens only an http(s) URL, the query
// percent-encoded, in a new tab with no opener and no referrer.

import assert from "node:assert/strict";
import test from "node:test";

import { isQuicklinkTemplate, openQuicklink, quicklinkUrl } from "../../src/widgets/top-bar/model/launcher/quicklinks.ts";

test("the query is encodeURIComponent'd into every {query}", () => {
  assert.equal(quicklinkUrl("https://example.com/s?q={query}&again={query}", "a b&c/d"), "https://example.com/s?q=a%20b%26c%2Fd&again=a%20b%26c%2Fd");
  assert.equal(quicklinkUrl("http://example.com/{query}", ""), "http://example.com/");
});

test("only http and https survive the URL parse", () => {
  for (const template of ["javascript:alert(1)//{query}", "JAVASCRIPT:alert({query})", "data:text/html,{query}", "vbscript:msgbox({query})", "file:///etc/{query}", "ftp://x/{query}", "  javascript:x"]) {
    assert.equal(quicklinkUrl(template, "q"), null, template);
  }
});

test("a query cannot inject a scheme through a bare {query} template", () => {
  assert.equal(quicklinkUrl("{query}", "javascript:alert(1)"), null);
  assert.equal(quicklinkUrl("{query}", "https://evil.example"), null);
});

test("a template must parse as http(s) on its own", () => {
  assert.equal(isQuicklinkTemplate("https://duck.example/?q={query}"), true);
  assert.equal(isQuicklinkTemplate("not a url {query}"), false);
  assert.equal(isQuicklinkTemplate("data:,{query}"), false);
});

test("opening uses _blank with noopener,noreferrer", () => {
  const calls: unknown[][] = [];
  openQuicklink("https://example.com/", (...args: unknown[]) => { calls.push(args); return null; });
  assert.deepEqual(calls, [["https://example.com/", "_blank", "noopener,noreferrer"]]);
});
