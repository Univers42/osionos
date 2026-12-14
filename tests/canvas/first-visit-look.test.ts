// A browser whose first visit found its storage empty is marked by index.html and has Liquid
// Glass as its default look; every other browser keeps ASAP (default-look.test.ts). These hold
// the mark, the rule that reads it (scripts/tokens/defaultLook.mjs) and every path that
// follows the rule, to the conditions of the first-visit ruling (groot ADR 0103, D3′).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { beforeEach } from "node:test";

import { appSources } from "./app-sources.ts";
import { firstPaint, INDEX_HTML } from "./first-paint.ts";
import { html, locationStub, props, resetPage, stored } from "./page-stub.ts";
import "./window-events.ts";

const { browserDefaultTheme, shownDefaultTheme, DEFAULT_THEME_NAME, FIRST_VISIT_KEY, FIRST_VISIT_THEME_NAME, FIRST_VISIT_VALUE } = await import("../../scripts/tokens/defaultLook.mjs");
const { defaultThemeName, shownDefaultThemeName } = await import("../../src/shared/config/defaultLook.ts");
const { applyCompiledTheme, applyStoredTheme, THEME_VARS_KEY } = await import("../../src/shared/config/themeApply.ts");
const { isThemeBasePinned, persistPalette, setThemeMode } = await import("../../src/shared/config/theme.ts");
const { compileTheme, parseThemeDoc } = await import("../../src/shared/config/themeDoc.ts");
const { SHIPPED_THEMES } = await import("../../src/shared/config/themes/index.ts");
const { useThemeLibrary } = await import("../../src/features/theme/model/useThemeLibrary.ts");
const { resetLook } = await import("../../src/features/theme/model/resetLook.ts");
const { restoreTheme } = await import("../../src/features/theme/model/restoreTheme.ts");
const { exportAppearance, importAppearance } = await import("../../src/features/theme/model/appearanceTransfer.ts");
const { DEFAULT_APPEARANCE } = await import("../../src/shared/config/theme.ts");

const LIBRARY_KEY = "osionos:theme-library";
const MARK = { [FIRST_VISIT_KEY]: FIRST_VISIT_VALUE };
// A profile that never chose the glass controls boots Refracting (glass kit 3, G3-9), whatever the look.
const REFRACTING = { glassControls: "refracting" };
const BUILT_IN = [{ theme: "light", palette: "warm", ...REFRACTING }, {}];
const compiled = (name: string) => compileTheme(parseThemeDoc(SHIPPED_THEMES.find((theme) => theme.name === name)).doc!);
const liquidGlass = compiled(FIRST_VISIT_THEME_NAME);
const asap = compiled(DEFAULT_THEME_NAME);
const reading = (storage: Record<string, string>) => (key: string) => storage[key] ?? null;
const shipsAll = () => true;

// The library is put on its first-visit initial state before storage empties: a setState is stored.
beforeEach(() => {
  applyCompiledTheme(null);
  useThemeLibrary.setState({ themes: {}, activeTheme: FIRST_VISIT_THEME_NAME });
  resetPage();
});

test("index.html marks a browser whose storage is empty, before it reads anything, and no other browser", () => {
  assert.deepEqual(firstPaint({}).stored, MARK);
  assert.deepEqual(firstPaint({ ...MARK }).stored, MARK);
  assert.deepEqual(firstPaint({ "osionos:appearance": "{}" }).stored, { "osionos:appearance": "{}" });
  const write = `if (localStorage.length === 0) localStorage.setItem('${FIRST_VISIT_KEY}', '${FIRST_VISIT_VALUE}')`;
  assert.equal(INDEX_HTML.split(write).length, 2, "one writer, spelling the rule's key and value");
  assert.equal(INDEX_HTML.split(".setItem(").length, 2, "and the head script stores nothing else");
  assert.equal(INDEX_HTML.indexOf("localStorage."), INDEX_HTML.indexOf("localStorage.length === 0"), "nothing touches storage before the mark");
});

test("the first paint of a marked browser is Liquid Glass in the system's mode, on the first visit and after", () => {
  for (const storage of [{}, { ...MARK, "osionos:appearance": "{}" }]) {
    const painted = firstPaint(storage);
    assert.deepEqual(painted.vars, liquidGlass.vars);
    assert.deepEqual(painted.dataset, { theme: "light", palette: "warm", material: "liquid-glass", ...REFRACTING });
  }
});

test("at first paint a stored mode or palette shows through the default, and a stored theme library ends it", () => {
  const chosen = firstPaint({ ...MARK, "osionos:theme-mode": "dark", "osionos:palette": "nord" });
  assert.deepEqual(chosen.dataset, { theme: "dark", palette: "nord", material: "liquid-glass", ...REFRACTING });
  const builtIn = firstPaint({ ...MARK, [LIBRARY_KEY]: "{}" });
  assert.deepEqual([builtIn.dataset, builtIn.vars], BUILT_IN);
  const own = { v: 1, base: "light", vars: { "--osio-bg-page": "#ffffff" } };
  assert.deepEqual(firstPaint({ ...MARK, [LIBRARY_KEY]: "{}", [THEME_VARS_KEY]: JSON.stringify(own) }).vars, own.vars);
});

test("only the exact mark counts: any other value leaves the browser on the ASAP rule", () => {
  for (const value of ["Liquid-Glass", " liquid-glass", "liquid-glass ", "1", ""]) {
    assert.equal(browserDefaultTheme(reading({ [FIRST_VISIT_KEY]: value }), shipsAll), DEFAULT_THEME_NAME, JSON.stringify(value));
    const painted = firstPaint({ [FIRST_VISIT_KEY]: value });
    assert.deepEqual(painted.vars, asap.vars, JSON.stringify(value));
    assert.equal(painted.dataset.material, undefined);
  }
});

test("the rule: a marked browser's default gives way to the theme library only; withdrawn, it is the ASAP rule again", () => {
  assert.equal(shownDefaultTheme(reading(MARK), shipsAll), FIRST_VISIT_THEME_NAME);
  for (const key of ["osionos:theme-mode", "osionos:palette"]) {
    assert.equal(shownDefaultTheme(reading({ ...MARK, [key]: "x" }), shipsAll), FIRST_VISIT_THEME_NAME, key);
  }
  assert.equal(shownDefaultTheme(reading({ ...MARK, [LIBRARY_KEY]: "{}" }), shipsAll), null);
  const withdrawn = (name: string) => name !== FIRST_VISIT_THEME_NAME;
  assert.equal(browserDefaultTheme(reading(MARK), withdrawn), DEFAULT_THEME_NAME);
  assert.equal(shownDefaultTheme(reading(MARK), withdrawn), DEFAULT_THEME_NAME);
  assert.equal(shownDefaultTheme(reading({ ...MARK, "osionos:palette": "nord" }), withdrawn), null);
});

test("the boot pass gives a marked browser Liquid Glass and stores nothing; a mode or a palette shows through, and still no theme is stored", () => {
  stored.set(FIRST_VISIT_KEY, FIRST_VISIT_VALUE);
  assert.equal(defaultThemeName(), FIRST_VISIT_THEME_NAME);
  applyStoredTheme();
  assert.equal(html.dataset.material, "liquid-glass");
  assert.deepEqual(Object.fromEntries(props), liquidGlass.vars);
  assert.deepEqual(Object.fromEntries(stored), MARK);
  setThemeMode("dark");
  persistPalette("nord");
  assert.equal(html.dataset.theme, "dark");
  assert.equal(isThemeBasePinned(), false);
  assert.equal(html.dataset.material, "liquid-glass");
  assert.deepEqual(Object.fromEntries(props), liquidGlass.vars);
  assert.equal(useThemeLibrary.getState().activeTheme, FIRST_VISIT_THEME_NAME);
  assert.deepEqual([...stored.keys()].sort(), [FIRST_VISIT_KEY, "osionos:palette", "osionos:theme-mode"]);
});

test("choosing the built-in look ends the default: the library is stored, and the next first paint is the built-in look", () => {
  stored.set(FIRST_VISIT_KEY, FIRST_VISIT_VALUE);
  applyStoredTheme();
  useThemeLibrary.getState().setActiveTheme(null);
  assert.equal(html.dataset.material, undefined);
  assert.equal(props.size, 0);
  assert.equal(shownDefaultThemeName(), null);
  const next = firstPaint(Object.fromEntries(stored));
  assert.deepEqual([next.dataset, next.vars], BUILT_IN);
});

test("the appearance reset returns a marked browser to Liquid Glass and caches it for the next first paint", () => {
  stored.set(FIRST_VISIT_KEY, FIRST_VISIT_VALUE);
  useThemeLibrary.getState().setActiveTheme(null);
  resetLook();
  assert.equal(useThemeLibrary.getState().activeTheme, FIRST_VISIT_THEME_NAME);
  assert.deepEqual(JSON.parse(stored.get(THEME_VARS_KEY) ?? "null"), { v: 1, ...liquidGlass });
  assert.equal(html.dataset.material, "liquid-glass");
});

test("restoring an appearance that names no theme, as undoing a reset to the built-in look does, shows the built-in look", () => {
  stored.set(FIRST_VISIT_KEY, FIRST_VISIT_VALUE);
  resetLook();
  const exported = exportAppearance({ appearance: DEFAULT_APPEARANCE, palette: "warm", mode: "system", theme: null });
  const builtIn = importAppearance(exported);
  assert.ok(builtIn.ok);
  assert.equal(builtIn.themeName, null, "an export with no theme names the built-in look");
  assert.equal(restoreTheme(builtIn), "");
  assert.equal(useThemeLibrary.getState().activeTheme, null);
  assert.equal(stored.has(THEME_VARS_KEY), false);
  assert.equal(html.dataset.material, undefined);
  assert.equal(restoreTheme({ themeName: DEFAULT_THEME_NAME }), "");
  assert.equal(useThemeLibrary.getState().activeTheme, DEFAULT_THEME_NAME);
  assert.equal(restoreTheme({ theme: { name: "Mine", base: "light", colors: { "bg-page": "#fafafa" } } }), "");
  assert.equal(useThemeLibrary.getState().activeTheme, "Mine");
  assert.equal(props.get("--osio-bg-page"), "#fafafa");
});

test("an appearance whose theme cannot be used here leaves the theme that shows, with a warning", () => {
  stored.set(FIRST_VISIT_KEY, FIRST_VISIT_VALUE);
  applyStoredTheme();
  const file = (extra: Record<string, unknown>) => JSON.stringify({ ...JSON.parse(exportAppearance({ appearance: DEFAULT_APPEARANCE, palette: "warm", mode: "system", theme: null })), ...extra });
  for (const extra of [{ themeName: "No Such Theme" }, { themeName: 7 }, { theme: { name: "Broken", colors: { "bg-page": "not a colour" } } }, { theme: "x" }]) {
    const result = importAppearance(file(extra));
    assert.ok(result.ok);
    assert.equal(result.theme, undefined, JSON.stringify(extra));
    assert.equal(result.themeName, undefined, JSON.stringify(extra));
    assert.equal(result.warnings.length, 1, JSON.stringify(extra));
    assert.equal(restoreTheme(result), "");
    assert.equal(useThemeLibrary.getState().activeTheme, FIRST_VISIT_THEME_NAME, JSON.stringify(extra));
    assert.equal(html.dataset.material, "liquid-glass", JSON.stringify(extra));
  }
  assert.equal(stored.has(LIBRARY_KEY), false, "and still nothing is stored for the default");
});

test("safe mode and the themes flag at off leave a marked browser on the built-in look, with no material", () => {
  for (const painted of [firstPaint({}, "?theme=safe"), firstPaint({}, "?osio.themes=0"), firstPaint({ ...MARK, "osio.themes": "off" })]) {
    assert.deepEqual([painted.dataset, painted.vars], BUILT_IN);
  }
  stored.set(FIRST_VISIT_KEY, FIRST_VISIT_VALUE);
  locationStub.search = "?theme=safe";
  applyStoredTheme();
  assert.equal(html.dataset.material, undefined);
  assert.equal(props.size, 0);
});

test("the generated first-visit block is Liquid Glass as the app compiles it, and the script spells the rule's keys (drift check)", () => {
  const block = /\/\* first-visit-look:begin[^*]*\*\/\s*var FIRST_VISIT_LOOK = (\{.*\});\s*\/\* first-visit-look:end \*\//.exec(INDEX_HTML);
  assert.ok(block, "index.html carries the generated block; run `npm run tokens`");
  assert.deepEqual(JSON.parse(block[1]), { v: 1, ...liquidGlass });
  assert.ok(INDEX_HTML.includes(`localStorage.getItem('${FIRST_VISIT_KEY}') === '${FIRST_VISIT_VALUE}'`));
  assert.ok(INDEX_HTML.includes(`localStorage.getItem('${LIBRARY_KEY}') === null) t = FIRST_VISIT_LOOK`));
});

test("the rule has one reader in the app, and nothing else spells a default theme's name or the mark", () => {
  const files = [...appSources("src"), ...appSources("packages/osionos-ui/src")].map((path) => [path, readFileSync(path, "utf8")] as const);
  assert.deepEqual(files.filter(([, text]) => text.includes("tokens/defaultLook.mjs")).map(([path]) => path), ["src/shared/config/defaultLook.ts"]);
  assert.deepEqual(files.filter(([, text]) => /DEFAULT_THEME_NAME|FIRST_VISIT_|osionos:default-look/.test(text)).map(([path]) => path), []);
});
