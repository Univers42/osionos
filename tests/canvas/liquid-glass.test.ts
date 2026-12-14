// The liquid-glass material: a theme's `material` token becomes <html data-material> only
// as the one known value, the stylesheets that select on it add no see-through surface, no
// blur and no outer shadow of their own, and text on the see-through menus keeps 4.5:1 over
// black and over white on every palette (groot ADR 0103, LG7 to LG12 and LG16).

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test, { beforeEach } from "node:test";

import { appSources } from "./app-sources.ts";
import { firstPaint } from "./first-paint.ts";
import { html, resetPage } from "./page-stub.ts";
import { readAppFile } from "./tokens-css.ts";
import "./window-events.ts";

const { resolvedTokens } = await import("../../scripts/tokens/aliases.mjs");
const { contrastRatio, hexToRgb, rgbToHex } = await import("../../scripts/tokens/oklch.mjs");
const { MODES, PALETTES } = await import("../../scripts/tokens/palettes.mjs");
const { applyCompiledTheme, THEME_VARS_KEY } = await import("../../src/shared/config/themeApply.ts");
const { compileTheme, parseThemeDoc } = await import("../../src/shared/config/themeDoc.ts");
const { MATERIALS, themeToken } = await import("../../src/shared/config/themeTokens.ts");
const { SHIPPED_THEMES } = await import("../../src/shared/config/themes/index.ts");
const { renameShadowedThemes } = await import("../../src/features/theme/model/useThemeLibrary.ts");
const { exportAppearance, importAppearance } = await import("../../src/features/theme/model/appearanceTransfer.ts");
const { DEFAULT_APPEARANCE } = await import("../../src/shared/config/theme.ts");
const { buildThemeSchema } = await import("../../src/features/theme-editor/model/themeSchema.ts");

const SHEETS = ["src/app/styles/liquid-glass.css", "src/app/styles/liquid-glass-controls.css"];
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const sheets = SHEETS.map((path) => withoutComments(readAppFile(path)));
const surface = withoutComments(readAppFile("src/app/styles/surface.css"));
const LIQUID_GLASS = SHIPPED_THEMES.find((theme) => theme.name === "Liquid Glass");

beforeEach(() => {
  applyCompiledTheme(null);
  resetPage();
});

test("only the one known material becomes the attribute; anything else, and no theme, removes it", () => {
  assert.deepEqual(MATERIALS, ["liquid-glass"]);
  applyCompiledTheme({ vars: { "--osio-material": "liquid-glass" } });
  assert.equal(html.dataset.material, "liquid-glass");
  for (const value of ["Liquid-Glass", " liquid-glass", "liquid-glass ", "glass", ""]) {
    applyCompiledTheme({ vars: { "--osio-material": value } });
    assert.equal(html.dataset.material, undefined, JSON.stringify(value));
  }
  applyCompiledTheme({ vars: { "--osio-material": "liquid-glass" } });
  applyCompiledTheme({ vars: { "--osio-radius": "4px" } });
  assert.equal(html.dataset.material, undefined, "a theme without the token");
  applyCompiledTheme({ vars: { "--osio-material": "liquid-glass" } });
  applyCompiledTheme(null);
  assert.equal(html.dataset.material, undefined, "no theme");
});

test("the token is a layout token whose grammar is the list of materials", () => {
  assert.equal(themeToken("material")?.group, "layout");
  const ok = parseThemeDoc({ name: "Mine", layout: { material: "liquid-glass" } });
  assert.deepEqual(ok.issues, []);
  assert.equal(compileTheme(ok.doc!).vars["--osio-material"], "liquid-glass");
  for (const value of ["Liquid-Glass", "frosted", "liquid-glass; x", "none"]) {
    const bad = parseThemeDoc({ name: "Mine", layout: { material: value } });
    assert.equal(bad.doc?.layout?.material, undefined, value);
    assert.ok(bad.issues.some((issue) => issue.path.join(".") === "layout.material"), value);
  }
  const schema = JSON.stringify(buildThemeSchema(() => ""));
  assert.match(schema, /"enum":\["liquid-glass"\]/, "the editor offers the value");
});

test("index.html mirrors the cached material before first paint, compared whole, and not in safe mode", () => {
  const cache = (material: string) => ({ "osionos:theme-library": "{}", [THEME_VARS_KEY]: JSON.stringify({ v: 1, vars: { "--osio-material": material, "--osio-radius-pane": "18px" } }) });
  assert.equal(firstPaint(cache("liquid-glass")).dataset.material, "liquid-glass");
  for (const value of ["Liquid-Glass", " liquid-glass", "glass"]) assert.equal(firstPaint(cache(value)).dataset.material, undefined, value);
  const safe = firstPaint(cache("liquid-glass"), "?theme=safe");
  assert.deepEqual([safe.dataset.material, safe.vars], [undefined, {}]);
  const off = firstPaint({ ...cache("liquid-glass"), "osio.themes": "0" });
  assert.deepEqual([off.dataset.material, off.vars], [undefined, {}]);
});

test("Liquid Glass ships as layout and motion only: it follows the person's mode and palette", () => {
  assert.ok(LIQUID_GLASS, "shipped");
  const { doc, issues } = parseThemeDoc(LIQUID_GLASS);
  assert.deepEqual(issues, []);
  assert.deepEqual([doc?.base, doc?.palette, doc?.colors], [undefined, undefined, undefined]);
  assert.equal(doc?.layout?.material, "liquid-glass");
  const compiled = compileTheme(doc!);
  assert.deepEqual([compiled.base, compiled.palette], [undefined, undefined]);
  assert.deepEqual(parseThemeDoc({ ...LIQUID_GLASS, name: "Liquid Glass copy" }).issues, [], "its duplicate in the editor");
});

test("an appearance backup carries Liquid Glass by name, there and back", () => {
  const text = exportAppearance({ appearance: DEFAULT_APPEARANCE, palette: "warm", mode: "system", theme: LIQUID_GLASS });
  assert.equal(JSON.parse(text).themeName, "Liquid Glass");
  const back = importAppearance(text);
  assert.ok(back.ok);
  assert.equal(back.themeName, "Liquid Glass");
});

test("a person's own theme named like a shipped one is renamed, and stays the active one", () => {
  const own = { name: "liquid glass", base: "dark" as const, colors: { "bg-page": "#101010" } };
  const kept = { name: "Mine", colors: { "bg-page": "#fafafa" } };
  const renamed = renameShadowedThemes({ themes: { "liquid-glass": own, mine: kept }, activeTheme: "liquid glass" });
  assert.deepEqual(Object.keys(renamed.themes).sort(), ["liquid-glass-2", "mine"]);
  assert.equal(renamed.themes["liquid-glass-2"].name, "liquid glass 2");
  assert.equal(renamed.activeTheme, "liquid glass 2");
  const untouched = { themes: { mine: kept }, activeTheme: "Liquid Glass" };
  assert.equal(renameShadowedThemes(untouched), untouched, "the shipped theme chosen, nothing to rename");
});

/** Every `property: value` of the material's two sheets, with the selector it sits under. */
function declarations(): { selector: string; property: string; value: string }[] {
  return sheets.flatMap((css) =>
    [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selector, body]) =>
      [...body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(([, property, value]) => ({ selector: selector.trim().replaceAll(/\s+/g, " "), property, value: value.trim().replaceAll(/\s+/g, " ") })),
    ),
  );
}

/** A shadow list split at its top-level commas. */
const layers = (value: string): string[] => value.split(/,(?![^()]*\))/).map((layer) => layer.trim());

test("the material's sheets declare no filter and no backdrop-filter, hide nothing and never name a pane or the sidebar card", () => {
  // The one blur they feed is the floating layers' entrance, through the property motion.css's
  // own menu transitions set; it lasts the entrance and reduced motion drops it.
  const blurs = declarations().filter((entry) => /blur\(/.test(entry.value)).map((entry) => entry.property);
  assert.deepEqual(blurs, ["--osio-overlay-from-filter"]);
  for (const css of sheets) {
    assert.ok(!/backdrop-filter|(^|[\s;{])filter\s*:/.test(css), "no filter and no backdrop-filter");
    assert.ok(!/data-osio-pane|data-osio-sidebar-card/.test(css), "panes and the sidebar card are left alone");
    assert.ok(!/--osio-lg-/.test(css), "knobs live outside the --osio- namespace");
    assert.ok(!/color-mix\([^)]*transparent/.test(css), "nothing here is see-through");
  }
  const opacity = declarations().filter((entry) => entry.property === "opacity");
  assert.deepEqual(opacity.map((entry) => entry.selector), ["from"], "opacity only inside the tick's keyframe");
});

// A stacking context on a list holds the fixed menus inside it under the list's neighbours:
// while the lens isolated the activity bar, the rail's Home menu opened under the sidebar.
test("no rule of the material makes a stacking context at rest", () => {
  const trapping = declarations().filter((entry) => ["isolation", "z-index", "contain", "will-change", "mix-blend-mode"].includes(entry.property));
  assert.deepEqual(trapping, []);
});

test("no --osio-* property reaches a filter in any stylesheet a theme could override", () => {
  const dir = new URL("../../src/app/styles/", import.meta.url).pathname;
  for (const name of readdirSync(dir).filter((file) => file.endsWith(".css"))) {
    const css = withoutComments(readFileSync(join(dir, name), "utf8"));
    const hits = [...css.matchAll(/(?:^|[\s;{])(?:-webkit-)?(?:backdrop-)?filter\s*:\s*[^;]*var\(--osio[^;]*;/g)].map((match) => match[0].trim());
    // Two internal properties feed a filter and predate the material: the overlay entrance and the
    // reading sheet over a page background. Neither is a theme token (themeTokens.ts
    // EXCLUDED_TOKENS), so no theme document can set them; this holds the list at those two.
    assert.deepEqual(hits.filter((hit) => !/var\(--osio-(?:overlay-from-filter|bgx-sheet-filter)[,)]/.test(hit)), [], name);
  }
  for (const internal of ["overlay-from-filter", "bgx-sheet-filter"]) assert.equal(themeToken(internal), undefined, internal);
});

test("every shadow the material adds is inset, or one the plain look already casts in that place", () => {
  const ALREADY_CAST = new Set(["var(--osio-e1)", "var(--osio-e2)"]);
  const NOTHING = new Set(["none", "0 0 transparent", "var(--lg-lens-shadow, 0 0 transparent)"]);
  const KNOBS = new Set(["var(--lg-rim)", "var(--lg-well)"]);
  const shadows = declarations().filter((entry) => ["box-shadow", "--lg-rim", "--lg-well", "--lg-lens-shadow", "--osio-pane-shadow", "--osio-dock-shadow"].includes(entry.property));
  assert.ok(shadows.length > 10);
  for (const { selector, property, value } of shadows) {
    for (const layer of layers(value)) {
      const fine = layer.startsWith("inset ") || NOTHING.has(layer) || KNOBS.has(layer) || ALREADY_CAST.has(layer);
      assert.ok(fine, `${selector} { ${property}: ${layer} }`);
      if (property === "--lg-rim" || property === "--lg-well") assert.ok(layer.startsWith("inset ") || NOTHING.has(layer), `${property} must be inset: ${layer}`);
    }
  }
  // --osio-e2 is the deeper step: only a pane (clipped next to a framed page, shell.css) and
  // the hover of a filled button, which has always cast it.
  const deeper = shadows.filter((entry) => entry.value.includes("var(--osio-e2)")).map((entry) => entry.property + " @ " + entry.selector);
  assert.equal(deeper.length, 2, deeper.join("\n"));
  assert.ok(deeper.some((entry) => entry.startsWith("--osio-pane-shadow")) && deeper.some((entry) => entry.includes(":hover")));
});

// Caveat: a text match on each selector's tail. It holds the shape every rule here uses (the
// guard last, on the subject) and would miss a guard written some other equivalent way.
test("a shadow on anything that can take focus stands down for the focus ring's own inset tint", () => {
  const subjects = declarations()
    .filter((entry) => entry.property === "box-shadow")
    .flatMap((entry) => entry.selector.split(/,(?![^()]*\))(?=\s*:root)/).map((selector) => selector.trim()));
  assert.ok(subjects.length >= 12, `only ${subjects.length} shadow rules found`);
  // Not focusable: the lens (a pseudo-element), the switch's knob and the checkbox's box (spans).
  const exempt = /(?:::before|[>+] span)$/;
  const guarded = /:not\((?:[^()]|\([^()]*\))*:focus-visible\)$/;
  assert.deepEqual(subjects.filter((selector) => !exempt.test(selector) && !guarded.test(selector)), []);
});

test("a stored library with an entry the rename cannot read comes back as stored", () => {
  const nameless = { themes: { "liquid-glass": { colors: {} }, mine: { name: "Mine" } }, activeTheme: "Mine" } as never;
  assert.equal(renameShadowedThemes(nameless), nameless);
  const notADoc = { themes: { "liquid-glass": null }, activeTheme: null } as never;
  assert.equal(renameShadowedThemes(notADoc), notADoc);
});

test("every class and hook the material's selectors name still exists in the app or the kit", () => {
  const code = [...appSources("src"), ...appSources("packages/osionos-ui/src")].map((file) => readFileSync(file, "utf8")).join("\n") + readAppFile("src/app/styles/recipes.css") + readAppFile("src/app/styles/menu-recipes.css") + readAppFile("src/app/styles/motion.css");
  const css = sheets.join("\n");
  const literals = new Set([...css.matchAll(/\[class\*="([^"]+)"\]/g)].map((match) => match[1]));
  const hooks = new Set([...css.matchAll(/\[(data-(?:osio-button|osio-popover|modal-overlay|drop-list|drag-source|drop-shift|settling|active|testid)|aria-label)(?:="([^"]+)")?\]/g)].map((match) => match[2] ?? match[1]));
  const classes = new Set([...css.matchAll(/\.(osio-[a-z-]+)/g)].map((match) => match[1]));
  assert.ok(literals.size >= 8 && hooks.size >= 8 && classes.size >= 4);
  for (const wanted of [...literals, ...hooks, ...classes]) assert.ok(code.includes(wanted), `nothing in the app spells ${wanted}`);
});

const blend = (front: string, share: number, back: string): string => {
  const [fg, bg] = [hexToRgb(front), hexToRgb(back)];
  const channel = (key: "r" | "g" | "b") => Math.round(fg[key] * share + bg[key] * (1 - share));
  return rgbToHex({ r: channel("r"), g: channel("g"), b: channel("b") });
};

/** The first capture of `pattern` in `css`, as a share between 0 and 1. */
function share(css: string, pattern: RegExp, what: string): number {
  const found = pattern.exec(css);
  assert.ok(found, `${what} not found`);
  return Number(found[1]) / 100;
}

const CONSUMERS = String.raw`:where\(\.osio-surface-overlay, \[class\*="bg-\[var\(--osio-overlay-bg\)\]"\]\)\s*\{`;
const TINT = String.raw`\s*background-color: color-mix\(in srgb, var\(--osio-overlay-bg\) (\d+)%, transparent\);`;
const tint = {
  light: share(surface, new RegExp(String.raw`\[data-material="liquid-glass"\] ${CONSUMERS}${TINT}\s*--osio-fg-subtle: var\(--lg-fg-subtle\);`), "the light tint with its lifted subtle text"),
  dark: share(surface, new RegExp(String.raw`\[data-material="liquid-glass"\]\[data-theme="dark"\] ${CONSUMERS}${TINT}\s*--osio-fg-muted: var\(--lg-fg-muted\);`), "the dark tint with its lifted muted text"),
};
const [lightRoot, darkRoot] = sheets[0].split(':root[data-material="liquid-glass"][data-theme="dark"]');
const LIFT = (tone: string) => new RegExp(String.raw`--lg-fg-${tone}: color-mix\(in srgb, var\(--osio-fg-default\) (\d+)%, var\(--osio-fg-${tone}\)\);`);
const lift = {
  light: { muted: 0, subtle: share(lightRoot, LIFT("subtle"), "light subtle lift") },
  dark: { muted: share(darkRoot, LIFT("muted"), "dark muted lift"), subtle: share(darkRoot, LIFT("subtle"), "dark subtle lift") },
};

test("the see-through menu keeps most of its own colour: at least 60% in light, 70% in dark", () => {
  assert.ok(tint.light >= 0.6 && tint.dark >= 0.7, JSON.stringify(tint));
  assert.match(readAppFile("src/app/styles/recipes.css"), /--osio-overlay-bg: var\(--osio-bg-elevated\);/);
  assert.match(surface, /\[data-material="liquid-glass"\]\) :where\(.*\)\s*\{[^}]*--osio-fg-muted: inherit;\s*--osio-fg-subtle: inherit;/, "the solid fallback gives the text its own colours back");
});

for (const palette of PALETTES) {
  for (const mode of MODES as readonly ("light" | "dark")[]) {
    test(`palette "${palette.id}" ${mode}: text on the see-through menu reaches 4.5:1 over black and over white`, () => {
      const tokens = resolvedTokens(palette, mode);
      const text = {
        default: tokens["--osio-fg-default"],
        muted: blend(tokens["--osio-fg-default"], lift[mode].muted, tokens["--osio-fg-muted"]),
        subtle: blend(tokens["--osio-fg-default"], lift[mode].subtle, tokens["--osio-fg-subtle"]),
      };
      for (const backdrop of ["#000000", "#ffffff"]) {
        const ground = blend(tokens["--osio-bg-elevated"], tint[mode], backdrop);
        for (const [tone, colour] of Object.entries(text)) {
          const ratio = contrastRatio(colour, ground);
          assert.ok(ratio >= 4.5, `${tone} text ${colour} on ${ground} (over ${backdrop}) is ${ratio.toFixed(2)}:1`);
        }
      }
    });
  }
}
