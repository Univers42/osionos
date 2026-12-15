/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-ai-guess-no-chat.test.ts                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS32: typing in the launcher may produce a guess, never a chat. The guess's whole
// module graph is walked from its hook; reaching the chat store, a conversation or a Quick AI
// run would let a keystroke start one.
// Caveat: a static walk of `@/` and relative specifiers that skips `import type`/`export type`
// statements, which the build erases. A module reached only through a package import
// (`@osionos/...`) or a computed `import()` is not followed, so it under-reports.

import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import test from "node:test";

const ROOT = resolve(import.meta.dirname, "../..");
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g;
const TYPE_ONLY = /\b(?:import|export)\s+type\s[^;]*?from\s*["'][^"']+["']/g;
const FORBIDDEN = [/^src\/features\/chat\//, /^src\/features\/ai\/api\/aiClient\.ts$/, /quickAiRun\.ts$/];

function resolveSpecifier(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) base = join(ROOT, "src", specifier.slice(2));
  else if (specifier.startsWith(".")) base = resolve(dirname(from), specifier);
  else return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(candidate) && statSync(candidate).isFile() && /\.tsx?$/.test(candidate)) return candidate;
  }
  return null;
}

function reachable(entry: string): Set<string> {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const [, specifier] of readFileSync(file, "utf8").replace(TYPE_ONLY, "").matchAll(SPECIFIER)) {
      const next = resolveSpecifier(file, specifier);
      if (next) queue.push(next);
    }
  }
  return new Set([...seen].map((file) => relative(ROOT, file)));
}

test("LS32: the AI guess never reaches the chat store, a conversation or a Quick AI run", () => {
  const graph = reachable(join(ROOT, "src/widgets/top-bar/model/useAiGuess.ts"));
  for (const expected of ["src/widgets/top-bar/model/launcher/guessAsker.ts", "src/features/ai/api/localGuess.ts"]) {
    assert.ok(graph.has(expected), `the walk follows the guess path (${expected})`);
  }
  const reached = [...graph].filter((file) => FORBIDDEN.some((pattern) => pattern.test(file)));
  assert.deepEqual(reached, []);
});
