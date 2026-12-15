// liquid-glass-surfaces.css is the one sheet of the material allowed a see-through colour, a
// backdrop-filter or an outer shadow. This holds the list of who has one, where each stands
// down, and that the reading ground, the dock and the code surfaces are not on it (groot ADR
// 0103 LG13, and ADR 0099 LF31 for the framed pages a neighbour's paint can disarm).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { appSources } from "./app-sources.ts";
import { canvasLights, controls, knobs, surfaces } from "./glass-model.ts";
import { readAppFile } from "./tokens-css.ts";

interface Declaration {
  selector: string;
  property: string;
  value: string;
  /** Where its rule starts in the sheet. */
  at: number;
}

/** Every `property: value` of the sheet with the selector it sits under, one entry per selector of a list. */
const declarations: Declaration[] = [...surfaces.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(({ 1: selectors, 2: body, index }) =>
  selectors.split(/,(?![^()]*\))(?=\s*:root)/).flatMap((selector) =>
    [...body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(([, property, value]) => ({ selector: selector.trim().replaceAll(/\s+/g, " "), property, value: value.trim().replaceAll(/\s+/g, " "), at: index })),
  ),
);

/** Who a selector paints, by the hook it ends on. */
const SUBJECTS: [string, RegExp][] = [
  ["the canvas", /\[data-osio-shell\]$/],
  ["the sidebar card", /\[data-osio-sidebar-card\]$/],
  ["a pane", /\[data-osio-pane\]$/],
  ["a tab strip", /\[data-osio-tabstrip\]$/],
  ["the search field", /\[data-testid="launcher-trigger"\](?::hover|:is\(\*, :hover\))?$/],
  ["the bottom panel", /\[data-testid="workbench-dock"\]$/],
  ["the bottom panel's header", /\[data-osio-panel-head\]$/],
  ["a pinned label in a floating layer", /\[class\*="sticky"\]\[class\*="bg-\[var\(--osio-overlay-bg\)\]"\]$/],
  ["a floating layer", /:where\(\.osio-surface-overlay, \[class\*="bg-\[var\(--osio-overlay-bg\)\]"\]\)$/],
  ["the knobs", /^:root\[data-material="liquid-glass"\](?:\[data-theme="dark"\])?$/],
];
const subjectOf = (selector: string) => SUBJECTS.find(([, pattern]) => pattern.test(selector))?.[0] ?? `unlisted: ${selector}`;
const subjects = (entries: Declaration[]) => [...new Set(entries.map((entry) => subjectOf(entry.selector)))].sort((a, b) => a.localeCompare(b));
const SEE_THROUGH = /color-mix\(.*transparent|^transparent$/;

test("every rule of the sheet paints something on the list", () => {
  assert.ok(declarations.length > 40);
  assert.deepEqual(subjects(declarations).filter((subject) => subject.startsWith("unlisted")), []);
});

test("a see-through ground belongs to the canvas, the sidebar card, a pane, the bottom panel, the search field or a floating layer", () => {
  const grounds = declarations.filter((entry) => ["background", "background-color", "background-image"].includes(entry.property) && SEE_THROUGH.test(entry.value));
  assert.deepEqual(subjects(grounds), ["a floating layer", "a pane", "a pinned label in a floating layer", "the bottom panel", "the bottom panel's header", "the canvas", "the search field", "the sidebar card"]);
});

test("only a floating layer has a backdrop-filter, and every number in it is a literal", () => {
  const filters = declarations.filter((entry) => /filter$/.test(entry.property));
  assert.deepEqual(subjects(filters), ["a floating layer", "a pinned label in a floating layer"]);
  for (const { selector, value } of filters) {
    const allowed = /^(?:none|blur\(\d+px\) saturate\([\d.]+\)(?: contrast\([\d.]+\))? brightness\([\d.]+\))$/;
    assert.match(value, allowed, selector);
  }
  const pinned = filters.filter((entry) => subjectOf(entry.selector) === "a pinned label in a floating layer");
  assert.deepEqual([...new Set(pinned.map((entry) => entry.value))], ["none"], "nothing blurs twice");
});

test("no outer shadow: every layer keeps the overlay chrome and focus rings of its theme", () => {
  assert.deepEqual(declarations.filter((entry) => entry.property === "box-shadow"), []);
  assert.ok(!/osio-launcher-panel/.test(surfaces), "the launcher keeps its geometry");
});

test("the sheet draws no layer of its own: no pseudo-element, no stacking context, no motion on the canvas", () => {
  assert.ok(!/::(?:before|after)/.test(surfaces), "no pseudo-element over content");
  const trapping = declarations.filter((entry) => ["isolation", "z-index", "contain", "will-change", "mix-blend-mode", "opacity", "transform", "filter", "animation", "background-attachment"].includes(entry.property));
  assert.deepEqual(trapping, []);
  const moving = declarations.filter((entry) => entry.property === "transition").map((entry) => subjectOf(entry.selector));
  assert.deepEqual(moving, ["the search field"], "only the search field animates, and only its own paint");
});

test("the contact dock, the code grounds and the reading ground stay opaque", () => {
  for (const css of [knobs, controls, surfaces]) {
    assert.ok(!/data-osio-dock(?!-)/.test(css.replace("--osio-dock-shadow", "")), "no rule of the material names the contact dock");
    assert.ok(!/color-mix\(in [a-z]+, var\(--osio-code-bg\)/.test(css), "the code ground is never mixed with transparent");
    assert.ok(!/osionos-page|--osio-bg-page/.test(css), "no rule of the material names the page");
  }
  const codeGround = declarations.filter((entry) => entry.value.includes("--osio-code-bg"));
  assert.deepEqual(subjects(codeGround), ["the bottom panel"], "only the bottom panel names the code ground");
  const panel = codeGround.filter((entry) => entry.property === "background-image");
  assert.equal(panel.length, 1);
  assert.match(panel[0].value, /linear-gradient\(to bottom, color-mix\(in srgb, var\(--osio-code-header-bg\) var\(--lg-chrome-tint\), transparent\), var\(--osio-code-bg\) 2\.25rem\)$/, "the terminal sits on its own ground from the bottom of the header down");
  assert.match(readAppFile("src/widgets/workbench/ui/WorkbenchDock.tsx"), /data-osio-panel-head className="flex h-9 /, "the panel's header is 2.25rem tall");
  const pane = declarations.filter((entry) => subjectOf(entry.selector) === "a pane" && entry.property === "background-image" && entry.value !== "none");
  assert.equal(pane.length, 1);
  assert.match(pane[0].value, /linear-gradient\(to bottom, color-mix\(in srgb, var\(--osio-bg-surface\) var\(--lg-chrome-tint\), transparent\), var\(--osio-bg-surface\) 2\.25rem\)$/, "solid from the bottom of the tab strip down");
  assert.match(readAppFile("src/widgets/workspace-grid/ui/TabStrip.tsx"), /data-osio-tabstrip\s+className="flex items-stretch h-9 /, "the tab strip is 2.25rem tall");
});

test("glass chrome exists only where the frame gap does: not compact (floating layers aside), not zen, not a phone, not the peek sidebar", () => {
  const chromeRules = declarations.filter((entry) => ["the sidebar card", "a pane", "a tab strip", "the bottom panel", "the bottom panel's header", "the search field", "a floating layer", "a pinned label in a floating layer"].includes(subjectOf(entry.selector)));
  const floating = ["a floating layer", "a pinned label in a floating layer"];
  for (const { selector } of chromeRules.filter((entry) => !floating.includes(subjectOf(entry.selector)))) assert.ok(selector.includes(':root:not([data-density="compact"])'), selector);
  // A floating layer has the page under it even in compact density, so it frosts there too.
  for (const { selector } of chromeRules.filter((entry) => floating.includes(subjectOf(entry.selector)))) assert.ok(selector.includes(":root:is(*, [data-density])") && !selector.includes("compact"), selector);
  for (const { selector } of chromeRules.filter((entry) => ["a pane", "a tab strip", "the bottom panel", "the bottom panel's header"].includes(subjectOf(entry.selector)))) assert.ok(selector.includes('[data-osio-shell]:not([data-zen="1"])'), selector);
  for (const { selector } of chromeRules.filter((entry) => subjectOf(entry.selector) === "the sidebar card")) assert.ok(selector.includes('aside:not([data-sidebar-mode="peek"])'), selector);
  const blocks = surfaces.split(/\n(?=@)/).filter((block) => /data-osio-sidebar-card|bg-\[var\(--osio-overlay-bg\)\]/.test(block) && !block.startsWith("@media (prefers-reduced-transparency"));
  assert.equal(blocks.length, 3, "the chrome, the floating layers, the pinned label");
  for (const block of blocks) assert.ok(block.startsWith("@media (width > 767.98px) {"), block.slice(0, 80));
});

test("reduced transparency, forced colours and more contrast put every see-through ground back solid", () => {
  const at = surfaces.lastIndexOf("@media (prefers-reduced-transparency: reduce), (forced-colors: active), (prefers-contrast: more) {");
  assert.ok(at > 0, "the solid block");
  const solid = surfaces.slice(at);
  assert.ok(!SEE_THROUGH.test(solid.replace(/transparent\)/g, "")) && !/color-mix/.test(solid), "nothing in it is see-through");
  // A see-through ground or a filter is undone by a later rule on the same subject that sets the same property, or the shorthand.
  const undoing = { background: ["background"], "background-color": ["background-color", "background"], "background-image": ["background-image", "background"], "backdrop-filter": ["backdrop-filter"], "-webkit-backdrop-filter": ["-webkit-backdrop-filter"], "box-shadow": ["box-shadow"] };
  const restored = declarations.filter((entry) => entry.at > at);
  const seeThrough = declarations.filter((entry) => entry.at < at && (SEE_THROUGH.test(entry.value) || /backdrop-filter$/.test(entry.property)) && subjectOf(entry.selector) !== "a pinned label in a floating layer");
  assert.ok(seeThrough.length >= 8);
  for (const { selector, property } of seeThrough) {
    const undone = restored.some((entry) => subjectOf(entry.selector) === subjectOf(selector) && (undoing[property as keyof typeof undoing] ?? []).includes(entry.property));
    assert.ok(undone, `${property} of ${subjectOf(selector)} is not put back solid`);
  }
  assert.match(solid, /\[data-osio-shell\] \{\s*background: var\(--osio-bg-canvas\);/);
});

// The chrome tint is sized against one light at its own strength: that holds only while no
// two lights can add up, so their boxes must not touch.
test("the canvas has four lights and no two overlap", () => {
  assert.equal(canvasLights.length, 4);
  for (const [index, a] of canvasLights.entries()) {
    for (const b of canvasLights.slice(index + 1)) {
      const apart = a.box[2] <= b.box[0] || b.box[2] <= a.box[0] || a.box[3] <= b.box[1] || b.box[3] <= a.box[1];
      assert.ok(apart, `${JSON.stringify(a.box)} overlaps ${JSON.stringify(b.box)}`);
    }
  }
  assert.ok(!/@keyframes|animation/.test(surfaces), "the canvas is still");
});

test("every hook and class the sheet names still exists in the app or the kit", () => {
  const code = [...appSources("src"), ...appSources("packages/osionos-ui/src")].map((file) => readFileSync(file, "utf8")).join("\n") + readAppFile("src/app/styles/recipes.css") + readAppFile("src/app/styles/launcher.css");
  const named = [...surfaces.matchAll(/\[(data-[a-z-]+)(?:="([^"]+)")?\]|\.(osio-[a-z-]+)|\[class\*="([^"]+)"\]/g)].map((match) => match[4] ?? match[3] ?? match[2] ?? match[1]);
  const wanted = new Set(named.filter((name) => !["liquid-glass", "compact", "dark", "flat", "peek", "1", "data-theme"].includes(name)));
  assert.ok(wanted.size >= 8, [...wanted].join(", "));
  for (const name of wanted) assert.ok(code.includes(name), `nothing in the app spells ${name}`);
});
