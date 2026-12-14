/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-address-row.test.ts                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's "Open <address>" row (ADR 0111): which text gets it, and when it leads.
import assert from "node:assert/strict";
import test from "node:test";

import { withAddressRow } from "../../src/widgets/top-bar/model/launcher/addressRow.ts";
import type { PaletteResult } from "../../src/widgets/top-bar/model/search.ts";

const row = (title: string, kind: PaletteResult["kind"] = "page"): PaletteResult => ({ id: `${kind}-${title}`, title, kind, run: () => undefined });
const ids = (rows: PaletteResult[]) => rows.map((result) => result.id);
const SETTLED = { pagesSettled: true, commands: [] };

test("text that is not an address gets no address row", () => {
  for (const text of ["best tea", "roadmap", "intranet", "javascript:alert(1)", ""]) {
    assert.deepEqual(ids(withAddressRow(text, [row("Roadmap")], () => undefined, SETTLED)), ["page-Roadmap"], text);
  }
});

test("the row names the normalised address and opens it in a web tab when chosen", () => {
  const opened: string[] = [];
  const rows = withAddressRow(" example.com/docs ", [], (url) => opened.push(url), SETTLED);
  assert.equal(rows[0]?.id, "web:address");
  assert.equal(rows[0]?.title, "Open https://example.com/docs");
  assert.deepEqual(opened, []);
  rows[0]?.run();
  assert.deepEqual(opened, ["https://example.com/docs"]);
});

test("a scheme, an IP, localhost or a port make the address row first, even over a same-titled page", () => {
  for (const text of ["https://example.com", "192.168.1.10", "localhost:3000", "localhost", "example.com:8080", "nas.local"]) {
    const rows = withAddressRow(text, [row(text), row("Other")], () => undefined, SETTLED);
    assert.equal(rows[0]?.id, "web:address", text);
  }
});

test("a bare dotted name leads only when no page or command has that exact title", () => {
  const rows = withAddressRow("example.com", [row("example.com notes")], () => undefined, SETTLED);
  assert.deepEqual(ids(rows), ["web:address", "page-example.com notes"]);
});

test("a page or command titled exactly like a bare dotted name keeps Enter; the address row follows the ranked rows", () => {
  for (const kind of ["page", "command"] as const) {
    const rows = withAddressRow("Notes.md", [row("notes.md", kind), row("Other")], () => undefined, SETTLED);
    assert.deepEqual(ids(rows), [`${kind}-notes.md`, "page-Other", "web:address"], kind);
  }
});

test("before the pages settle a bare dotted name follows the ranked rows, so Enter during Searching opens no address", () => {
  const unsettled = { pagesSettled: false, commands: [] };
  assert.deepEqual(ids(withAddressRow("notes.md", [row("Other")], () => undefined, unsettled)), ["page-Other", "web:address"]);
  assert.deepEqual(ids(withAddressRow("notes.md", [], () => undefined, unsettled)), ["web:address"]);
  assert.equal(withAddressRow("https://notes.md", [row("Other")], () => undefined, unsettled)[0]?.id, "web:address");
});

test("a command whose alias is exactly the typed text keeps Enter over a bare dotted name", () => {
  const commands = [{ id: "command-Open notes", aliases: ["notes.md"] }];
  const rows = withAddressRow("Notes.md", [row("Open notes", "command"), row("Other")], () => undefined, { pagesSettled: true, commands });
  assert.deepEqual(ids(rows), ["command-Open notes", "page-Other", "web:address"]);
  const later = withAddressRow("notes.md", [row("Other"), row("Open notes", "command")], () => undefined, { pagesSettled: true, commands });
  assert.equal(later[0]?.id, "web:address");
});
