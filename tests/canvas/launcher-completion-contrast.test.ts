/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-completion-contrast.test.ts               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's gray text reads at 4.5:1 on the input's background under every palette, mode
// and shipped theme (ADR 0114 LS6). The desktop input sits on the dialog panel
// (--osio-overlay-bg, which falls back to --osio-bg-elevated); the touch input on --osio-bg-surface.
// Caveat: a glass surface mixes overlay-bg with what is behind the window, so its real
// background is not a token; the check holds the opaque panel only.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import { resolvedTokens } from "../../scripts/tokens/aliases.mjs";
import { contrastRatio } from "../../scripts/tokens/oklch.mjs";
import { MODES, PALETTES } from "../../scripts/tokens/palettes.mjs";
import { COMPLETION_INK } from "../../src/widgets/top-bar/model/launcher/completion.ts";

type Tokens = Record<string, string>;

const isHex = (value: string | undefined): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

function inkFailures(tokens: Tokens): string[] {
  const ink = tokens[COMPLETION_INK];
  assert.ok(isHex(ink), `${COMPLETION_INK} resolves to a colour`);
  const panel = isHex(tokens["--osio-overlay-bg"]) ? tokens["--osio-overlay-bg"] : tokens["--osio-bg-elevated"];
  const failures: string[] = [];
  for (const [where, background] of [["panel", panel], ["touch", tokens["--osio-bg-surface"]]] as const) {
    assert.ok(isHex(background), `${where} background resolves to a colour`);
    const ratio = contrastRatio(ink, background);
    if (ratio < 4.5) failures.push(`${where}: ${ratio.toFixed(2)}`);
  }
  return failures;
}

for (const palette of PALETTES) {
  for (const mode of MODES) {
    test(`palette "${palette.id}" ${mode}: the launcher's gray text reads at 4.5:1`, () => {
      assert.deepEqual(inkFailures(resolvedTokens(palette, mode)), []);
    });
  }
}

const themesDir = new URL("../../src/shared/config/themes/", import.meta.url);
const shipped = readdirSync(themesDir)
  .filter((file) => file.endsWith(".json"))
  .map((file) => JSON.parse(readFileSync(new URL(file, themesDir), "utf8")) as { name: string; base?: string; colors?: Record<string, string> });

// A theme with no base sits on the person's own mode, so it is held in both.
for (const theme of shipped) {
  for (const base of theme.base ? [theme.base] : MODES) {
    test(`${theme.name}${theme.base ? "" : ` in ${base}`}: the launcher's gray text reads at 4.5:1`, () => {
      const tokens = {
        ...resolvedTokens(PALETTES[0], base),
        ...Object.fromEntries(Object.entries(theme.colors ?? {}).map(([key, value]) => [`--osio-${key}`, value])),
      };
      assert.deepEqual(inkFailures(tokens), []);
    });
  }
}
