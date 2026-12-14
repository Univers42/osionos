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

// The launcher's "Open <address>" row (ADR 0109): which text gets it, and when it leads.
import assert from "node:assert/strict";
import test from "node:test";

import { withAddressRow } from "../../src/widgets/top-bar/model/launcher/addressRow.ts";
import type { PaletteResult } from "../../src/widgets/top-bar/model/search.ts";

const row = (title: string, kind: PaletteResult["kind"] = "page"): PaletteResult => ({ id: `${kind}-${title}`, title, kind, run: () => undefined });
const ids = (rows: PaletteResult[]) => rows.map((result) => result.id);

test("text that is not an address gets no address row", () => {
  for (const text of ["best tea", "roadmap", "intranet", "javascript:alert(1)", ""]) {
    assert.deepEqual(ids(withAddressRow(text, [row("Roadmap")], () => undefined)), ["page-Roadmap"], text);
  }
});

test("the row names the normalised address and opens it in a web tab when chosen", () => {
  const opened: string[] = [];
  const rows = withAddressRow(" example.com/docs ", [], (url) => opened.push(url));
  assert.equal(rows[0]?.id, "web:address");
  assert.equal(rows[0]?.title, "Open https://example.com/docs");
  assert.deepEqual(opened, []);
  rows[0]?.run();
  assert.deepEqual(opened, ["https://example.com/docs"]);
});

test("a scheme, an IP, localhost or a port make the address row first, even over a same-titled page", () => {
  for (const text of ["https://example.com", "192.168.1.10", "localhost:3000", "localhost", "example.com:8080", "nas.local"]) {
    const rows = withAddressRow(text, [row(text), row("Other")], () => undefined);
    assert.equal(rows[0]?.id, "web:address", text);
  }
});

test("a bare dotted name leads only when no page or command has that exact title", () => {
  const rows = withAddressRow("example.com", [row("example.com notes")], () => undefined);
  assert.deepEqual(ids(rows), ["web:address", "page-example.com notes"]);
});

test("a page or command titled exactly like a bare dotted name keeps Enter; the address row follows the ranked rows", () => {
  for (const kind of ["page", "command"] as const) {
    const rows = withAddressRow("Notes.md", [row("notes.md", kind), row("Other")], () => undefined);
    assert.deepEqual(ids(rows), [`${kind}-notes.md`, "page-Other", "web:address"], kind);
  }
});
