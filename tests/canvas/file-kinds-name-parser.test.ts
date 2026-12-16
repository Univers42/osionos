/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   file-kinds-name-parser.test.ts                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { compoundSuffixes, fileBaseName, fileExtension } from "../../src/shared/file-kinds/nameParser.ts";
import { fileExtension as reExported } from "../../src/features/ide/model/ideLanguages.ts";

// FI-2: one name primitive. ideLanguages re-exports it; the icon resolver parses with it.
test("FI-2: ideLanguages re-exports the same fileExtension function", () => {
  assert.equal(reExported, fileExtension);
});

test("fileExtension: last dot, lowercased; no dot means the whole name", () => {
  const cases: readonly (readonly [string, string])[] = [
    ["main.py", "py"], ["archive.tar.gz", "gz"], ["Dockerfile", "dockerfile"],
    ["UPPER.TS", "ts"], ["MiXeD.JsOn", "json"], [".env", ".env"], [".hidden", ".hidden"],
    ["dir/sub/file.rs", "rs"], ["/abs/path/Main.java", "java"], ["  spaced.ts  ", "ts"],
    ["noext", "noext"], ["trailing.", ""], ["", ""], ["x.", ""], ["a.b.c.py", "py"],
  ];
  for (const [name, ext] of cases) assert.equal(fileExtension(name), ext, JSON.stringify(name));
});

test("fileBaseName: last segment, trimmed, lowercased", () => {
  assert.equal(fileBaseName("/a/b/C.TS"), "c.ts");
  assert.equal(fileBaseName("  README.md  "), "readme.md");
  assert.equal(fileBaseName("plain"), "plain");
  // Backslash is not a separator here: the explorer's names use forward slashes.
  assert.equal(fileBaseName("a\\b.ts"), "a\\b.ts");
});

test("compoundSuffixes: longest first, leading dot never starts one", () => {
  assert.deepEqual(compoundSuffixes("main.d.ts"), ["d.ts", "ts"]);
  assert.deepEqual(compoundSuffixes("archive.tar.gz"), ["tar.gz", "gz"]);
  assert.deepEqual(compoundSuffixes("a.b.c.py"), ["b.c.py", "c.py", "py"]);
  assert.deepEqual(compoundSuffixes(".env.local"), ["local"]);
  assert.deepEqual(compoundSuffixes(".env"), []);
  assert.deepEqual(compoundSuffixes("noext"), []);
  assert.deepEqual(compoundSuffixes("trailing."), []);
  assert.deepEqual(compoundSuffixes("x..y"), [".y", "y"]);
});
