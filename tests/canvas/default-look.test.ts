// ASAP is the look of everybody who has not chosen one. "Chosen" is a stored mode,
// palette or theme-library entry (scripts/tokens/defaultLook.mjs); the first-paint
// block in index.html, the boot pass, the library's initial state and the
// appearance reset all follow that one rule.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { beforeEach } from "node:test";
import vm from "node:vm";

import "./window-events.ts";

const stored = new Map<string, string>();
const localStorageStub = {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => void stored.set(key, String(value)),
  removeItem: (key: string) => void stored.delete(key),
  clear: () => stored.clear(),
  key: (index: number) => [...stored.keys()][index] ?? null,
  get length() {
    return stored.size;
  },
};
const props = new Map<string, string>();
const html = {
  dataset: {} as Record<string, string>,
  style: {
    setProperty: (name: string, value: string) => void props.set(name, value),
    removeProperty: (name: string) => void props.delete(name),
    getPropertyValue: (name: string) => props.get(name) ?? "",
  },
};
const locationStub = { search: "", hash: "" };
Object.assign(globalThis, {
  window: globalThis,
  document: { documentElement: html },
  localStorage: localStorageStub,
  location: locationStub,
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
});

const { DEFAULT_THEME_NAME, LOOK_CHOICE_KEYS } = await import("../../scripts/tokens/defaultLook.mjs");
const { hasExplicitLookChoice, initialActiveTheme } = await import("../../src/shared/config/defaultLook.ts");
const { applyCompiledTheme, applyStoredTheme, THEME_VARS_KEY } = await import("../../src/shared/config/themeApply.ts");
const { isThemeBasePinned, isThemePalettePinned, persistPalette, setThemeMode } = await import("../../src/shared/config/theme.ts");
const { compileTheme, parseThemeDoc } = await import("../../src/shared/config/themeDoc.ts");
const { SHIPPED_THEMES } = await import("../../src/shared/config/themes/index.ts");
const { dropMissingActiveTheme, useThemeLibrary } = await import("../../src/features/theme/model/useThemeLibrary.ts");
const { resetLook } = await import("../../src/features/theme/model/resetLook.ts");

const ASAP = SHIPPED_THEMES.find((theme) => theme.name === DEFAULT_THEME_NAME);
assert.ok(ASAP, "the default theme is shipped");
const compiledAsap = compileTheme(parseThemeDoc(ASAP).doc!);
const INDEX_HTML = readFileSync(new URL("../../index.html", import.meta.url), "utf8");

beforeEach(() => {
  applyCompiledTheme(null);
  useThemeLibrary.setState({ themes: {}, activeTheme: DEFAULT_THEME_NAME });
  stored.clear();
  props.clear();
  for (const key of Object.keys(html.dataset)) delete html.dataset[key];
  locationStub.search = "";
});

test("a stored mode, palette or theme-library entry is an explicit choice; nothing stored is not", () => {
  assert.deepEqual(LOOK_CHOICE_KEYS, ["osionos:theme-mode", "osionos:palette", "osionos:theme-library"]);
  assert.equal(hasExplicitLookChoice(), false);
  assert.equal(initialActiveTheme(), "ASAP");
  for (const key of LOOK_CHOICE_KEYS) {
    stored.clear();
    stored.set(key, "x");
    assert.equal(hasExplicitLookChoice(), true, key);
    assert.equal(initialActiveTheme(), null, key);
  }
  stored.clear();
  stored.set("osionos:appearance", "{}");
  assert.equal(hasExplicitLookChoice(), false, "appearance axes are not a choice of look");
});

test("the boot pass gives a person with no choice ASAP, dark, and writes nothing to storage", () => {
  applyStoredTheme();
  assert.equal(props.get("--osio-bg-canvas"), compiledAsap.vars["--osio-bg-canvas"]);
  assert.equal(html.dataset.theme, "dark");
  assert.equal(stored.size, 0);
  // The default paints dark but pins nothing: the mode and palette controls stay open to a choice.
  assert.equal(isThemeBasePinned(), false);
  assert.equal(isThemePalettePinned(), false);
});

test("choosing a mode on the implicit default shows that mode now, without ASAP", () => {
  applyStoredTheme();
  setThemeMode("light");
  assert.equal(html.dataset.theme, "light");
  assert.equal(props.size, 0);
  assert.equal(useThemeLibrary.getState().activeTheme, null);
});

test("a chosen ASAP (the reset) pins dark like any chosen theme", () => {
  resetLook();
  assert.equal(isThemeBasePinned(), true);
  setThemeMode("light");
  assert.equal(html.dataset.theme, "dark");
});

test("the boot pass leaves the built-in look to a person who chose a palette", () => {
  stored.set("osionos:palette", "nord");
  applyStoredTheme();
  assert.equal(props.size, 0);
  assert.equal(isThemeBasePinned(), false);
});

test("choosing a palette on the implicit default drops ASAP now, as the next visit will", () => {
  applyStoredTheme();
  persistPalette("nord");
  assert.equal(useThemeLibrary.getState().activeTheme, null);
  assert.equal(props.size, 0);
});

test("the appearance reset returns to ASAP and caches it for the next first paint", () => {
  stored.set("osionos:palette", "nord");
  useThemeLibrary.setState({ activeTheme: null });
  resetLook();
  assert.equal(useThemeLibrary.getState().activeTheme, "ASAP");
  assert.deepEqual(JSON.parse(stored.get(THEME_VARS_KEY) ?? "null"), { v: 1, ...compiledAsap });
  assert.equal(props.get("--osio-bg-canvas"), compiledAsap.vars["--osio-bg-canvas"]);
});

test("a stored active theme that no longer exists gives way to the built-in look at boot, cache included", () => {
  const withdrawn = { v: 1, base: "light", vars: { "--osio-bg-page": "#fefefe", "--osio-radius-pane": "22px" } };
  stored.set(THEME_VARS_KEY, JSON.stringify(withdrawn));
  stored.set("osionos:theme-library", JSON.stringify({ state: { themes: {}, activeTheme: "Withdrawn Theme" }, version: 0 }));
  useThemeLibrary.setState({ activeTheme: "Withdrawn Theme" });
  for (const [name, value] of Object.entries(withdrawn.vars)) props.set(name, value);
  applyStoredTheme();
  assert.equal(props.get("--osio-radius-pane"), "22px", "the boot pass still trusts the cache");
  dropMissingActiveTheme();
  assert.equal(props.size, 0);
  assert.equal(stored.has(THEME_VARS_KEY), false);
  assert.equal(useThemeLibrary.getState().activeTheme, null);
  assert.equal(JSON.parse(stored.get("osionos:theme-library") ?? "{}").state.activeTheme, null);
});

test("the boot guard leaves a theme that exists, shipped or the person's own", () => {
  const own = { name: "Mine", base: "light" as const, colors: { "bg-page": "#fafafa" } };
  useThemeLibrary.setState({ themes: { mine: own }, activeTheme: "Mine" });
  stored.set(THEME_VARS_KEY, JSON.stringify({ v: 1, base: "light", vars: { "--osio-bg-page": "#fafafa" } }));
  applyStoredTheme();
  dropMissingActiveTheme();
  assert.equal(useThemeLibrary.getState().activeTheme, "Mine");
  assert.equal(props.get("--osio-bg-page"), "#fafafa");
  useThemeLibrary.setState({ themes: {}, activeTheme: DEFAULT_THEME_NAME });
  dropMissingActiveTheme();
  assert.equal(useThemeLibrary.getState().activeTheme, DEFAULT_THEME_NAME);
});

/** Runs index.html's head script against the given storage; returns what it wrote on <html>. */
function firstPaint(storage: Record<string, string>) {
  const script = [...INDEX_HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((body) => body.includes("default-look")) ?? "";
  const vars: Record<string, string> = {};
  const root = { dataset: { theme: "light", palette: "warm" } as Record<string, string>, style: { setProperty: (k: string, v: string) => void (vars[k] = v) } };
  const memory = new Map(Object.entries(storage));
  const context = {
    document: { documentElement: root },
    localStorage: { getItem: (key: string) => memory.get(key) ?? null },
    location: { search: "" },
    URLSearchParams,
    window: { matchMedia: () => ({ matches: false }) },
  };
  vm.runInNewContext(script, context);
  return { dataset: root.dataset, vars };
}

test("index.html paints ASAP before any module loads for a person with no choice", () => {
  const painted = firstPaint({});
  assert.equal(painted.dataset.theme, "dark");
  assert.deepEqual(painted.vars, compiledAsap.vars);
});

test("index.html paints a chosen mode or the cached chosen theme, never ASAP over a choice", () => {
  assert.deepEqual(firstPaint({ "osionos:theme-mode": "light" }), { dataset: { theme: "light", palette: "warm" }, vars: {} });
  const own = { v: 1, base: "light", vars: { "--osio-bg-page": "#ffffff" } };
  assert.deepEqual(firstPaint({ "osionos:theme-library": "{}", [THEME_VARS_KEY]: JSON.stringify(own) }).vars, own.vars);
});

test("the generated first-paint block is ASAP as the app compiles it (drift check)", () => {
  const block = /\/\* default-look:begin[^*]*\*\/\s*var DEFAULT_LOOK = (\{.*\});\s*var LOOK_KEYS = (\[.*\]);\s*\/\* default-look:end \*\//.exec(INDEX_HTML);
  assert.ok(block, "index.html carries the generated block; run `npm run tokens`");
  assert.deepEqual(JSON.parse(block[1]), { v: 1, ...compiledAsap });
  assert.deepEqual(JSON.parse(block[2]), [...LOOK_CHOICE_KEYS]);
  assert.match(INDEX_HTML, /<html lang="en" data-theme="dark" data-palette="warm">/);
});
