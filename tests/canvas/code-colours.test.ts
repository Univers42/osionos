// The "Code colours" axis end to end in the generated stylesheet: every palette × mode ×
// choice resolves all ten syntax tokens by the cascade the browser would run on <html>,
// each reads at 4.5:1 on the code background (--osio-code-bg, the surface the editor
// paints), mono's Theme set is coloured above a chroma floor while its Monochrome choice
// keeps today's greys, and the axis round-trips and writes the attribute Monaco watches.

import assert from "node:assert/strict";
import test from "node:test";

import { contrastRatio, hexToOklch } from "../../scripts/tokens/oklch.mjs";
import { MODES, PALETTES } from "../../scripts/tokens/palettes.mjs";
import { SYNTAX_ROLES } from "../../scripts/tokens/syntax.mjs";
import { GENERATED_STYLESHEET } from "../../scripts/tokens/stylesheet.mjs";
import { APPEARANCE_ATTRIBUTES, DEFAULT_APPEARANCE, applyAppearance, parseAppearance } from "../../src/shared/config/theme.ts";
import { blocksOf, readAppFile } from "./tokens-css.ts";

// The grey-detection floor is 0.05 (syntax.mjs); mono's Theme set must sit clearly above
// it. 0.06 leaves room for hex rounding without admitting a set that still reads as grey.
const COLOURED_FLOOR = 0.06;
const GREY_CEILING = 0.02;
const CHOICES = ["theme", "colourful", "monochrome"] as const;

const blocks = blocksOf(readAppFile(GENERATED_STYLESHEET), /.+/);

/** The specificity of a compound selector that paints <html> itself, or null when it
 *  cannot (a descendant selector paints a subtree, never the root). */
function matchesRoot(selector: string, html: Record<string, string>): number | null {
  if (/\s/.test(selector)) return null;
  let specificity = selector.startsWith(":root") ? 1 : 0;
  const rest = selector.replace(/^:root/, "");
  const attributes = [...rest.matchAll(/\[([\w-]+)(?:="([\w-]+)")?\]/g)];
  if (rest.replace(/\[([\w-]+)(?:="([\w-]+)")?\]/g, "") !== "") return null;
  for (const [, name, value] of attributes) {
    specificity += 1;
    const key = name.replace(/^data-/, "").replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
    if (value === undefined ? html[key] === undefined : html[key] !== value) return null;
  }
  return specificity;
}

/** The declarations <html> carries for a dataset, merged by specificity then source order. */
function cascade(html: Record<string, string>): Record<string, string> {
  const matched: { specificity: number; order: number; declarations: Record<string, string> }[] = [];
  let order = 0;
  for (const [selectorList, declarations] of blocks) {
    for (const selector of selectorList.split(",")) {
      const specificity = matchesRoot(selector.trim(), html);
      if (specificity !== null) matched.push({ specificity, order, declarations });
    }
    order += 1;
  }
  matched.sort((a, b) => a.specificity - b.specificity || a.order - b.order);
  return Object.assign({}, ...matched.map((entry) => entry.declarations)) as Record<string, string>;
}

// Caveat: resolves only `var(--x)` and `var(--x, fallback)`, which is all the syntax and
// code-ground tokens use; a calc() or color-mix() comes back as written.
function reader(tokens: Record<string, string>) {
  const resolve = (value: string, depth = 0): string =>
    depth > 20 ? value : value.replace(/var\((--[\w-]+)(?:\s*,\s*([^()]*))?\)/g, (_, name: string, fallback?: string) =>
      tokens[name] !== undefined ? resolve(tokens[name], depth + 1) : (fallback ?? "").trim());
  return (name: string) => resolve(tokens[name] ?? "").trim();
}

// The code chrome sits on :root in global.css (--osio-code-bg: var(--osio-bg-surface));
// the generated sheet supplies the palette tokens it resolves against.
const CODE_ROOT = blocksOf(readAppFile("src/app/styles/global.css"), /^:root$/).get(":root") ?? {};

function syntaxOf(paletteId: string, mode: string, choice: (typeof CHOICES)[number]) {
  const html: Record<string, string> = { theme: mode, palette: paletteId };
  if (choice !== "theme") html.codeColours = choice;
  const read = reader({ ...CODE_ROOT, ...cascade(html) });
  const set = Object.fromEntries(SYNTAX_ROLES.map((role) => [role, read(`--osio-syntax-${role}`)]));
  return { set, codeBg: read("--osio-code-bg") };
}

const meanChroma = (set: Record<string, string>) =>
  SYNTAX_ROLES.reduce((sum, role) => sum + hexToOklch(set[role]).c, 0) / SYNTAX_ROLES.length;

for (const palette of PALETTES as { id: string }[]) {
  for (const mode of MODES as string[]) {
    for (const choice of CHOICES) {
      test(`${palette.id} ${mode} ${choice}: every syntax token resolves and reads on the code background`, () => {
        const { set, codeBg } = syntaxOf(palette.id, mode, choice);
        assert.match(CODE_ROOT["--osio-code-bg"] ?? "", /var\(--osio-bg-surface\)/, "the editor's code ground is the surface");
        assert.match(codeBg, /^#[0-9A-F]{6}$/i, "the code background resolves");
        for (const role of SYNTAX_ROLES) {
          assert.match(set[role], /^#[0-9A-F]{6}$/i, `${role} resolves to a colour`);
          const ratio = contrastRatio(set[role], codeBg);
          assert.ok(ratio >= 4.5, `${role} ${set[role]} on ${codeBg} is ${ratio.toFixed(2)}:1`);
        }
      });
    }
  }
}

for (const mode of MODES as string[]) {
  test(`mono ${mode}: Theme is coloured above the floor, Monochrome keeps today's greys`, () => {
    const theme = syntaxOf("mono", mode, "theme").set;
    assert.ok(meanChroma(theme) >= COLOURED_FLOOR, `mean chroma ${meanChroma(theme).toFixed(4)} >= ${COLOURED_FLOOR}`);
    const keywordHue = hexToOklch(theme.keyword).h;
    const stringHue = hexToOklch(theme.string).h;
    const apart = Math.min(Math.abs(keywordHue - stringHue), 360 - Math.abs(keywordHue - stringHue));
    assert.ok(apart >= 60, `keyword and string hues ${apart.toFixed(0)}° apart`);
    const greys = syntaxOf("mono", mode, "monochrome").set;
    assert.ok(meanChroma(greys) <= GREY_CEILING, "the Monochrome choice is grey");
    const todays = mode === "light" ? { keyword: "#1A1A1A", comment: "#737373" } : { keyword: "#F0F0F0", comment: "#858585" };
    assert.equal(greys.keyword, todays.keyword);
    assert.equal(greys.comment, todays.comment);
  });

  test(`mono ${mode}: the three choices paint three different keyword colours`, () => {
    const keywords = CHOICES.map((choice) => syntaxOf("mono", mode, choice).set.keyword);
    assert.equal(new Set(keywords).size, 3, keywords.join(", "));
  });

  test(`colourful ${mode}: one shared set on every palette`, () => {
    const [first, ...rest] = (PALETTES as { id: string }[]).map((palette) => syntaxOf(palette.id, mode, "colourful").set);
    for (const set of rest) assert.deepEqual(set, first);
    assert.ok(meanChroma(first) >= COLOURED_FLOOR, "the shared set is vivid");
  });

  test(`monochrome ${mode}: every palette's greys stay grey`, () => {
    for (const palette of PALETTES as { id: string }[]) {
      const set = syntaxOf(palette.id, mode, "monochrome").set;
      assert.ok(meanChroma(set) <= GREY_CEILING, `${palette.id} mean chroma ${meanChroma(set).toFixed(4)}`);
    }
  });
}

test("a colourful palette keeps its own syntax set for Theme", () => {
  assert.equal(syntaxOf("nord", "dark", "theme").set.keyword, "#97B8D8");
  assert.equal(syntaxOf("solarized", "light", "theme").set.string, "#1B7268");
});

test("the code-colours axis round-trips, falls back on junk, and defaults to Theme", () => {
  const stored = (value: unknown) => parseAppearance(JSON.stringify(value));
  assert.equal(DEFAULT_APPEARANCE.codeColours, "theme");
  for (const choice of CHOICES) assert.equal(stored({ codeColours: choice }).codeColours, choice);
  for (const junk of ["", "vivid", 3, null, ["colourful"], {}]) assert.equal(stored({ codeColours: junk }).codeColours, "theme");
  assert.equal(parseAppearance(null).codeColours, "theme");
});

test("applyAppearance writes data-code-colours, removes it at the default, and Monaco watches it", () => {
  const root = { dataset: {} as Record<string, string | undefined>, style: { setProperty() {}, removeProperty() {} } };
  const globals = globalThis as unknown as { document?: unknown };
  const previous = globals.document;
  globals.document = { documentElement: root };
  try {
    applyAppearance({ ...DEFAULT_APPEARANCE, codeColours: "colourful" });
    assert.equal(root.dataset.codeColours, "colourful");
    applyAppearance({ ...DEFAULT_APPEARANCE, codeColours: "monochrome" });
    assert.equal(root.dataset.codeColours, "monochrome");
    applyAppearance(DEFAULT_APPEARANCE);
    assert.equal(root.dataset.codeColours, undefined);
  } finally {
    globals.document = previous;
  }
  assert.ok(APPEARANCE_ATTRIBUTES.includes("data-code-colours"), "the editor's theme observer follows the attribute");
});