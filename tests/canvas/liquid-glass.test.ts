// The liquid-glass material: what puts <html data-material> on (a theme's `material` token, or
// the Liquid Glass surface on a theme that does not refuse it), and what the two paint-only
// sheets may do: no see-through surface, no blur and no outer shadow of their own (groot ADR
// 0103, LG7 to LG12). liquid-glass-surfaces.test.ts holds the see-through sheet and
// liquid-glass-contrast.test.ts the text contrast on it.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test, { beforeEach } from "node:test";

import { appSources } from "./app-sources.ts";
import { firstPaint } from "./first-paint.ts";
import { html, locationStub, resetPage, stored } from "./page-stub.ts";
import { readAppFile } from "./tokens-css.ts";
import "./window-events.ts";

const { applyCompiledTheme, THEME_VARS_KEY } = await import("../../src/shared/config/themeApply.ts");
const { compileTheme, parseThemeDoc } = await import("../../src/shared/config/themeDoc.ts");
const { MATERIALS, themeToken } = await import("../../src/shared/config/themeTokens.ts");
const { SHIPPED_THEMES } = await import("../../src/shared/config/themes/index.ts");
const { renameShadowedThemes } = await import("../../src/features/theme/model/useThemeLibrary.ts");
const { exportAppearance, importAppearance } = await import("../../src/features/theme/model/appearanceTransfer.ts");
const { applyAppearance, DEFAULT_APPEARANCE, previewAppearance } = await import("../../src/shared/config/theme.ts");
const { parseAppearance, SURFACES } = await import("../../src/shared/config/appearance.ts");
const { buildThemeSchema } = await import("../../src/features/theme-editor/model/themeSchema.ts");

const SHEETS = ["src/app/styles/liquid-glass.css", "src/app/styles/liquid-glass-controls.css"];
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const sheets = SHEETS.map((path) => withoutComments(readAppFile(path)));
const LIQUID_GLASS = SHIPPED_THEMES.find((theme) => theme.name === "Liquid Glass");

beforeEach(() => {
  applyCompiledTheme(null);
  resetPage();
});

test("only a known material becomes the attribute; anything else, a refusal and no theme remove it", () => {
  assert.deepEqual(MATERIALS, ["liquid-glass", "none"]);
  applyCompiledTheme({ vars: { "--osio-material": "liquid-glass" } });
  assert.equal(html.dataset.material, "liquid-glass");
  for (const value of ["Liquid-Glass", " liquid-glass", "liquid-glass ", "glass", "none", ""]) {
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

test("the Liquid Glass surface wears the material on any theme that does not refuse it", () => {
  const liquid = { ...DEFAULT_APPEARANCE, surface: "liquid" as const };
  applyAppearance(liquid);
  assert.deepEqual([html.dataset.surface, html.dataset.material], ["liquid", "liquid-glass"], "no theme");
  applyCompiledTheme({ vars: { "--osio-radius": "4px" } });
  assert.equal(html.dataset.material, "liquid-glass", "a theme with no say");
  applyCompiledTheme({ vars: { "--osio-material": "none" } });
  assert.equal(html.dataset.material, undefined, "a theme that refuses");
  applyCompiledTheme(null);
  for (const surface of SURFACES.filter((value) => value !== "liquid")) {
    applyAppearance({ ...DEFAULT_APPEARANCE, surface });
    assert.equal(html.dataset.material, undefined, surface);
  }
  previewAppearance({ surface: "liquid" });
  assert.equal(html.dataset.material, "liquid-glass", "hovering the option in Settings previews it");
  previewAppearance(null);
  assert.equal(html.dataset.material, undefined, "and leaving it puts the stored surface back");
  const highContrast = SHIPPED_THEMES.find((theme) => theme.name === "High Contrast");
  assert.equal(highContrast?.layout?.material, "none", "High Contrast refuses it");
});

test("safe mode and the themes switch write no material, from a theme or from the surface", () => {
  for (const search of ["?theme=safe", "?osio.themes=0"]) {
    locationStub.search = search;
    applyAppearance({ ...DEFAULT_APPEARANCE, surface: "liquid" });
    assert.equal(html.dataset.material, undefined, `${search}: the surface`);
    applyCompiledTheme({ vars: { "--osio-material": "liquid-glass" } });
    assert.equal(html.dataset.material, undefined, `${search}: a theme`);
    applyCompiledTheme(null);
  }
});

// The rollback path: a build that does not know a stored surface shows Solid and leaves the
// stored value alone, here and in its index.html, whose list of surfaces it is not in.
test("a surface this build does not know reads as Solid", () => {
  stored.set("osionos:appearance", JSON.stringify({ surface: "liquid-2" }));
  assert.equal(parseAppearance(stored.get("osionos:appearance") ?? null).surface, "solid");
  assert.equal(firstPaint({ "osionos:appearance": JSON.stringify({ surface: "liquid-2" }) }).dataset.surface, undefined);
  assert.equal(parseAppearance(JSON.stringify({ surface: "liquid" })).surface, "liquid");
});

test("the token is a layout token whose grammar is the list of materials", () => {
  assert.equal(themeToken("material")?.group, "layout");
  for (const value of MATERIALS) {
    const ok = parseThemeDoc({ name: "Mine", layout: { material: value } });
    assert.deepEqual(ok.issues, [], value);
    assert.equal(compileTheme(ok.doc!).vars["--osio-material"], value);
  }
  for (const value of ["Liquid-Glass", "frosted", "liquid-glass; x", "None"]) {
    const bad = parseThemeDoc({ name: "Mine", layout: { material: value } });
    assert.equal(bad.doc?.layout?.material, undefined, value);
    assert.ok(bad.issues.some((issue) => issue.path.join(".") === "layout.material"), value);
  }
  const schema = JSON.stringify(buildThemeSchema(() => ""));
  assert.match(schema, /"enum":\["liquid-glass","none"\]/, "the editor offers the values");
});

test("index.html mirrors the material before first paint, compared whole, and not in safe mode", () => {
  const cache = (material: string) => ({ "osionos:theme-library": "{}", [THEME_VARS_KEY]: JSON.stringify({ v: 1, vars: { "--osio-material": material, "--osio-radius-pane": "18px" } }) });
  assert.equal(firstPaint(cache("liquid-glass")).dataset.material, "liquid-glass");
  for (const value of ["Liquid-Glass", " liquid-glass", "glass", "none"]) assert.equal(firstPaint(cache(value)).dataset.material, undefined, value);
  const safe = firstPaint(cache("liquid-glass"), "?theme=safe");
  assert.deepEqual([safe.dataset.material, safe.vars], [undefined, {}]);
  const off = firstPaint({ ...cache("liquid-glass"), "osio.themes": "0" });
  assert.deepEqual([off.dataset.material, off.vars], [undefined, {}]);

  const liquid = { "osionos:appearance": JSON.stringify({ surface: "liquid" }) };
  const onDefault = firstPaint({ ...liquid, "osionos:palette": "nord" });
  assert.deepEqual([onDefault.dataset.surface, onDefault.dataset.material], ["liquid", "liquid-glass"], "the surface, with no theme");
  assert.equal(firstPaint({ ...liquid, ...cache("glass") }).dataset.material, "liquid-glass", "the surface, on a theme with no say");
  assert.equal(firstPaint({ ...liquid, ...cache("none") }).dataset.material, undefined, "the surface, on a theme that refuses");
  assert.equal(firstPaint(liquid, "?theme=safe").dataset.material, undefined, "the surface, in safe mode");
  assert.equal(firstPaint({ ...liquid, "osio.themes": "off" }).dataset.material, undefined, "the surface, with themes off");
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
// The one exception is a glass host (ruling "glass kit 2", G2-6): the engine's canvas sits at
// z-index -1 and needs its host to hold it. A host is a Button or the header's search pill (K4-1a),
// buttons both, and neither holds a menu: the launcher opens in a portal.
test("no rule of the material makes a stacking context at rest, but a glass button for its own canvas", () => {
  const trapping = declarations().filter((entry) => ["isolation", "z-index", "contain", "will-change", "mix-blend-mode"].includes(entry.property));
  assert.deepEqual(trapping, [{ selector: ':root[data-material="liquid-glass"] :where([data-glass-host])', property: "isolation", value: "isolate" }]);
  assert.match(readAppFile("packages/osionos-ui/src/atoms/Button.tsx"), /<button type=\{type\} data-osio-button="" data-glass-host=/, "the host is the Button itself");
  const hosts = [...appSources("src"), ...appSources("packages/osionos-ui/src")]
    .filter((file) => file.endsWith(".tsx") && !file.includes("/vendor/") && /data-glass-host=/.test(readFileSync(file, "utf8")));
  assert.deepEqual(hosts.sort(), ["packages/osionos-ui/src/atoms/Button.tsx", "src/widgets/top-bar/ui/LauncherTrigger.tsx"], "nothing else is a glass host");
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
    // (A shadow taken away, however firmly, is not one added.)
    for (const layer of layers(value.replace(/\s*!important$/, ""))) {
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
  const shadowRules = declarations().filter((entry) => entry.property === "box-shadow");
  // A rule that takes every shadow away for good takes the focus wash with it (a glass host,
  // whose glass draws its own): its subject wears a stronger outline instead (G2-17).
  const taking = shadowRules.filter((entry) => /^none\s*!important$/.test(entry.value));
  for (const { selector } of taking) {
    const ring = declarations().find((entry) => entry.selector === `${selector}:focus-visible` && entry.property === "outline-color");
    assert.match(ring?.value ?? "", /^color-mix\(in srgb, var\(--osio-fg-default\) \d+%, transparent\)$/, `${selector} keeps a focus outline`);
  }
  const subjects = shadowRules
    .filter((entry) => !taking.includes(entry))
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
  const code = [...appSources("src"), ...appSources("packages/osionos-ui/src")].map((file) => readFileSync(file, "utf8")).join("\n") + readAppFile("src/app/styles/recipes.css") + readAppFile("src/app/styles/menu-recipes.css") + readAppFile("src/app/styles/motion.css") + readAppFile("src/app/styles/tab-drag.css");
  const css = sheets.join("\n");
  const literals = new Set([...css.matchAll(/\[class\*="([^"]+)"\]/g)].map((match) => match[1]));
  const hooks = new Set([...css.matchAll(/\[(data-(?:osio-button|osio-popover|modal-overlay|drop-list|drag-source|drop-shift|settling|active|testid)|aria-label)(?:="([^"]+)")?\]/g)].map((match) => match[2] ?? match[1]));
  const classes = new Set([...css.matchAll(/\.(osio-[a-z-]+)/g)].map((match) => match[1]));
  assert.ok(literals.size >= 8 && hooks.size >= 8 && classes.size >= 4);
  for (const wanted of [...literals, ...hooks, ...classes]) assert.ok(code.includes(wanted), `nothing in the app spells ${wanted}`);
});
