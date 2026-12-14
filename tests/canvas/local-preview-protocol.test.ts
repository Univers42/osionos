/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   local-preview-protocol.test.ts                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The preview URL's grammar and the frame's preview message (ADR 0112 LP12, LP13): the page admits a
// preview only for main's token shape and a plain path, and a typed asap-preview address stays refused.
import assert from "node:assert/strict";
import test from "node:test";

import { EDITOR_OPEN_PREVIEW, readEditorToApp } from "@/features/machines/model/editorFrameProtocol";
import { readAddress } from "@/shared/lib/webTab/browserUrl";
import { isPreviewAddress, isPreviewUrl } from "@/shared/lib/webTab/previewUrl";

const TOKEN = "pabcdefghijklm234567nopqrst";
const BASE = `asap-preview://${TOKEN}/`;

const ACCEPTED = [
  `${BASE}index.html`,
  `${BASE}site/docs/page.htm`,
  `${BASE}report%20final.pdf`,
  `${BASE}a-b_c~d.e/f(1)@x.html`,
  `${BASE}caf%C3%A9.html`,
];

const REFUSED: Array<[string, unknown]> = [
  ["a number", 42],
  ["no path", BASE],
  ["no slash after the token", `asap-preview://${TOKEN}`],
  ["a token one short", `asap-preview://p${"a".repeat(25)}/a.html`],
  ["a token one long", `asap-preview://p${"a".repeat(27)}/a.html`],
  ["a token without the prefix", `asap-preview://q${"a".repeat(26)}/a.html`],
  ["a token outside base32", `asap-preview://p${"a".repeat(25)}1/a.html`],
  ["an upper-case token", `asap-preview://P${"A".repeat(26)}/a.html`],
  ["an upper-case scheme", `ASAP-PREVIEW://${TOKEN}/a.html`],
  ["userinfo", `asap-preview://me@${TOKEN}/a.html`],
  ["userinfo after the token", `asap-preview://${TOKEN}@evil/a.html`],
  ["a port", `asap-preview://${TOKEN}:80/a.html`],
  ["a query", `${BASE}a.html?x=1`],
  ["a fragment", `${BASE}a.html#top`],
  ["a dot-dot segment", `${BASE}a/../b.html`],
  ["an encoded dot-dot", `${BASE}a/%2e%2e/b.html`],
  ["a dot segment", `${BASE}./a.html`],
  ["an empty segment", `${BASE}a//b.html`],
  ["an encoded slash", `${BASE}a%2fb.html`],
  ["an encoded backslash", `${BASE}a%5Cb.html`],
  ["a backslash", `${BASE}a\\b.html`],
  ["an encoded NUL", `${BASE}a%00.html`],
  ["a broken escape", `${BASE}a%zz.html`],
  ["a space", `${BASE}a b.html`],
  ["a newline", `${BASE}a\n.html`],
  ["over the length cap", `${BASE}${"a".repeat(2048)}.html`],
  ["another scheme", "https://example.com/a.html"],
];

test("main's preview URLs pass the grammar", () => {
  for (const url of ACCEPTED) assert.equal(isPreviewUrl(url), true, url);
});

test("anything off the grammar is refused", () => {
  for (const [why, url] of REFUSED) assert.equal(isPreviewUrl(url), false, why);
});

test("a preview address is told apart by its scheme alone, so a malformed one still counts as ended", () => {
  assert.equal(isPreviewAddress(`${BASE}a.html`), true);
  assert.equal(isPreviewAddress("asap-preview://broken"), true);
  assert.equal(isPreviewAddress("https://example.com/"), false);
  assert.equal(isPreviewAddress(undefined), false);
});

test("the frame's preview message is admitted with a valid url, a base name and a placement", () => {
  for (const placement of ["beside", "here"] as const) {
    const message = { type: EDITOR_OPEN_PREVIEW, url: `${BASE}index.html`, title: "index.html", placement };
    assert.deepEqual(readEditorToApp(message), message);
  }
});

test("the preview message is refused for a bad url, a title with a path, a bad placement or no placement", () => {
  const good = { type: EDITOR_OPEN_PREVIEW, url: `${BASE}index.html`, title: "index.html", placement: "here" };
  assert.equal(readEditorToApp({ ...good, url: `${BASE}index.html?x` }), null);
  assert.equal(readEditorToApp({ ...good, url: "https://example.com/" }), null);
  assert.equal(readEditorToApp({ ...good, title: "site/index.html" }), null);
  assert.equal(readEditorToApp({ ...good, title: "" }), null);
  assert.equal(readEditorToApp({ ...good, placement: "window" }), null);
  assert.equal(readEditorToApp({ type: EDITOR_OPEN_PREVIEW, url: good.url, title: good.title }), null);
});

test("a preview may name its file by an opaque key, never by anything else", () => {
  const good = { type: EDITOR_OPEN_PREVIEW, url: `${BASE}doc.pdf`, title: "doc.pdf", placement: "here", file: "abcdefghij0123456789wxyz" };
  assert.deepEqual(readEditorToApp(good), good);
  assert.equal(readEditorToApp({ ...good, file: "r1:docs/doc.pdf" }), null);
  assert.equal(readEditorToApp({ ...good, file: 7 }), null);
});

test("a typed asap-preview address is refused as a scheme (LP13)", () => {
  assert.deepEqual(readAddress(`${BASE}index.html`), { reason: "refused-scheme" });
});
