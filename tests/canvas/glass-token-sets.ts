// Every token set the Liquid Glass material can sit on: each palette in each mode, and each shipped
// theme that does not refuse the material, over its palette, in the modes it allows.
import type { Mode, Tokens } from "./glass-model.ts";
import "./page-stub.ts";

const { resolvedTokens } = await import("../../scripts/tokens/aliases.mjs");
const { MODES, PALETTES } = await import("../../scripts/tokens/palettes.mjs");
const { DEFAULT_PALETTE } = await import("../../src/shared/config/theme.ts");
const { compileTheme, parseThemeDoc } = await import("../../src/shared/config/themeDoc.ts");
const { SHIPPED_THEMES } = await import("../../src/shared/config/themes/index.ts");

export interface TokenSet {
  name: string;
  mode: Mode;
  tokens: Tokens;
}

const HEX = /^#[0-9a-f]{6}$/i;
export const tokenSets: TokenSet[] = PALETTES.flatMap((palette: { id: string }) => (MODES as readonly Mode[]).map((mode) => ({ name: `${palette.id} ${mode}`, mode, tokens: resolvedTokens(palette, mode) })));
for (const theme of SHIPPED_THEMES) {
  const { doc } = parseThemeDoc(theme);
  if (!doc?.colors || doc.layout?.material === "none") continue;
  const compiled = compileTheme(doc);
  const palette = PALETTES.find((entry: { id: string }) => entry.id === (compiled.palette ?? DEFAULT_PALETTE));
  for (const mode of (compiled.base ? [compiled.base] : MODES) as readonly Mode[]) {
    const own = Object.fromEntries(Object.entries(compiled.vars).filter(([, value]) => HEX.test(value as string)));
    tokenSets.push({ name: `${theme.name} ${mode}`, mode, tokens: { ...resolvedTokens(palette, mode), ...own } });
  }
}
