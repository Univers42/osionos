/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   web-tab-address.test.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// ADR 0110 BD3, BD7, BM1, BM2: the page's copy of the web tab's address rules. The cases are the
// desktop's fixture (apps/osionos-electron/test/fixtures/browser-url-cases.json), copied byte for
// byte, so the page and main answer every row the same way.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import {
  DEFAULT_SEARCH_TEMPLATE, MAX_URL, fillSearchTemplate, isBrowsableUrl, isPrivateAddress, isSearchTemplate, normalizeBrowserUrl, readAddress,
} from "../../src/shared/lib/webTab/index.ts";

type Row = { input: string; expect: string | null };
const CASES = JSON.parse(readFileSync(join(import.meta.dirname, "../../src/shared/lib/webTab/browser-url-cases.json"), "utf8")) as Row[];

test("BD3: normalizeBrowserUrl answers every row of the shared address table", () => {
  assert.ok(CASES.length >= 40, `${CASES.length} rows`);
  for (const { input, expect } of CASES) assert.equal(normalizeBrowserUrl(input), expect, JSON.stringify(input.slice(0, 60)));
});

test("BD3: the table holds the Caveat case and both outcomes", () => {
  assert.ok(CASES.some((row) => row.input === "notes.md" && row.expect === "https://notes.md/"));
  assert.ok(CASES.some((row) => row.expect === null) && CASES.some((row) => row.expect !== null));
});

test("BD3: readAddress names the reason the desktop answers with", () => {
  assert.deepEqual(readAddress("javascript:alert(1)"), { reason: "refused-scheme" });
  assert.deepEqual(readAddress("hello world"), { reason: "not-an-address" });
  assert.deepEqual(readAddress(`https://example.com/${"a".repeat(MAX_URL)}`), { reason: "too-long" });
  assert.deepEqual(readAddress("example.com"), { url: "https://example.com/" });
});

test("BD3: a URL exactly at the limit is kept, one past it is refused", () => {
  const base = "https://example.com/";
  assert.equal(normalizeBrowserUrl(base + "a".repeat(MAX_URL - base.length))?.length, MAX_URL);
  assert.equal(normalizeBrowserUrl(base + "a".repeat(MAX_URL + 1 - base.length)), null);
});

test("BD3: isBrowsableUrl takes http and https with a host and no credentials", () => {
  for (const ok of ["https://example.com/", "http://10.0.0.1:8080/x"]) assert.equal(isBrowsableUrl(ok), true, ok);
  const refused = ["file:///etc/passwd", "javascript:alert(1)", "app://osionos/", "about:blank", "https://u@example.com/", "https://:p@example.com/", "http://", "not a url", ""];
  for (const bad of refused) assert.equal(isBrowsableUrl(bad), false, bad);
});

test("BM1/BM2: loopback, private, shared, link-local and this-network hosts are private", () => {
  const priv = ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.0.10", "100.64.0.1", "169.254.169.254", "0.0.0.0", "2130706433",
    "0x7f.1", "127.1", "localhost", "LOCALHOST.", "app.localhost", "::", "::1", "[::1]", "fc00::1", "fd12:3456::1", "fe80::1", "::ffff:127.0.0.1",
    "[::ffff:10.0.0.1]", "::ffff:192.168.1.1", "64:ff9b::10.0.0.1"];
  for (const host of priv) assert.equal(isPrivateAddress(host), true, host);
});

test("BM1/BM2: public addresses and names are not private", () => {
  const pub = ["8.8.8.8", "172.15.255.255", "172.32.0.1", "192.169.0.1", "100.63.255.255", "100.128.0.1", "1.1.1.1", "example.com",
    "localhost.example.com", "2606:4700::1111", "fec0::1", "::2", "::ffff:8.8.8.8", "", "a b"];
  for (const host of pub) assert.equal(isPrivateAddress(host), false, host);
});

test("BD7: the default template and a two-slot template are accepted", () => {
  assert.equal(isSearchTemplate(DEFAULT_SEARCH_TEMPLATE), true);
  assert.equal(isSearchTemplate("https://example.com/search/{query}?again={query}"), true);
  assert.equal(isSearchTemplate("https://münchen.de/?q={query}"), true);
});

const REFUSED_TEMPLATES: Array<[string, string]> = [
  ["a non-https scheme", "http://example.com/?q={query}"],
  ["a javascript: template", "javascript:{query}"],
  ["a file: template", "file:///tmp/{query}"],
  ["no {query}", "https://example.com/?q="],
  ["{query} in the host", "https://{query}.example.com/"],
  ["{query} glued to the host", "https://example.com{query}/"],
  ["a username and password", "https://u:p@example.com/?q={query}"],
  ["a username", "https://u@example.com/?q={query}"],
  ["an IPv4 loopback host", "https://127.0.0.1/?q={query}"],
  ["localhost", "https://localhost/?q={query}"],
  ["a private IPv4 host", "https://192.168.1.1/?q={query}"],
  ["an IPv6 loopback literal", "https://[::1]/?q={query}"],
  ["an IPv4-mapped private literal", "https://[::ffff:10.0.0.1]/?q={query}"],
  ["a space in the host", "https://exa mple.com/?q={query}"],
  ["past 2048 characters", `https://example.com/?q={query}${"a".repeat(MAX_URL)}`],
];
for (const [why, template] of REFUSED_TEMPLATES) {
  test(`BD7: a search template with ${why} is refused`, () => {
    assert.equal(isSearchTemplate(template), false);
    assert.equal(fillSearchTemplate(template, "x"), null);
  });
}

test("BD7: every {query} is filled once with the percent-encoded query", () => {
  assert.equal(fillSearchTemplate(DEFAULT_SEARCH_TEMPLATE, "a b&c=d"), "https://duckduckgo.com/?q=a%20b%26c%3Dd");
  assert.equal(fillSearchTemplate("https://e.com/{query}/{query}", "x"), "https://e.com/x/x");
  assert.equal(fillSearchTemplate("https://e.com/?q={query}", "{query}"), "https://e.com/?q=%7Bquery%7D");
  assert.equal(fillSearchTemplate("https://e.com/?q={query}", "@evil.com/"), "https://e.com/?q=%40evil.com%2F");
  assert.equal(fillSearchTemplate("https://e.com/?q={query}", "javascript:alert(1)"), "https://e.com/?q=javascript%3Aalert(1)");
  assert.equal(fillSearchTemplate("https://e.com/?q={query}", "file:///etc/passwd"), "https://e.com/?q=file%3A%2F%2F%2Fetc%2Fpasswd");
});

test("BD7: a filled URL past the limit is refused", () => {
  assert.equal(fillSearchTemplate("https://e.com/?q={query}", "a".repeat(MAX_URL)), null);
});
