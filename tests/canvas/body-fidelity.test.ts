/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   body-fidelity.test.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// LF43 (groot ruling disk-file-tabs, Amendment C): a foreign .omd body opens editable only when
// body -> blocks -> body renders to the same HTML as the body on disk.
import assert from "node:assert/strict";
import test from "node:test";

import type { PageEntry } from "../../src/entities/page/model/types.ts";
import { fileToPage, pageToFile } from "../../src/features/page-file/model/pageFileCodec.ts";
import { splitFrontMatter } from "../../src/features/page-file/model/frontMatter.ts";
import { rendersTheSame } from "../../src/features/page-file/model/bodyFidelity.ts";

// The body a save would write: the file parsed into blocks, then encoded again.
function bodyAfterSave(body: string): string {
  const parsed = fileToPage(body);
  const page = { _id: "p1", title: "T", ...parsed.patch, content: parsed.content } as PageEntry;
  return splitFrontMatter(pageToFile(page)).body;
}

// `editable` is what the guard answers today. The codec writes list items apart
// ("- first\n\n- second") and the engine renders those as one list per item, so every list of
// two or more items opens read-only: the ruling wants the `*`/`-` fixture editable, which needs
// a codec re-rule (ruling U6), not a weaker guard.
const FIXTURES: ReadonlyArray<{ name: string; body: string; editable: boolean }> = [
  { name: "an HTML block", body: '<div align="center">\n<b>Hi</b>\n</div>\n\nAfter.\n', editable: false },
  { name: "reference links", body: 'See [the docs][1].\n\n[1]: https://example.com/docs "Docs"\n', editable: true },
  { name: "footnotes", body: "A claim.[^1]\n\n[^1]: The source.\n", editable: false },
  { name: "an aligned table", body: "| a | b |\n|:--|--:|\n| 1 | 2 |\n", editable: true },
  { name: "a 3-space nested list", body: "- one\n   - two\n- three\n", editable: false },
  { name: "* vs - bullets", body: "* first\n* second\n", editable: false },
];

for (const fixture of FIXTURES) {
  test(`LF43: ${fixture.name} ${fixture.editable ? "stays editable" : "opens read-only"}`, () => {
    assert.equal(rendersTheSame(fixture.body, bodyAfterSave(fixture.body)), fixture.editable);
  });
}

test("LF43: a single * bullet renders like the - bullet a save writes", () => {
  assert.equal(rendersTheSame("* only\n", bodyAfterSave("* only\n")), true);
});

test("LF43: the same body renders the same", () => {
  assert.equal(rendersTheSame("# Title\n\nText.\n", "# Title\n\nText.\n"), true);
});

test("LF43: a changed word is not the same render", () => {
  assert.equal(rendersTheSame("Text one.\n", "Text two.\n"), false);
});
