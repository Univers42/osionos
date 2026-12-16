// Glass kit 4, K4-0 (devil 2026-12-14): the library's GlassPopup, vendored as P7/P8. G4-4: each
// change is recorded and pinned. G4-8: the frosted panel it falls back to keeps text 4.5:1.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import { leastContrast } from "./glass-model.ts";
import { tokenSets } from "./glass-token-sets.ts";

const kit = "packages/osionos-ui/src/glass/vendor/kit";
const popup = readFileSync(`${kit}/glass-popup.tsx`, "utf8");
const record = readFileSync(`${kit}/VENDOR.md`, "utf8");
const code = popup.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
const css = readFileSync("src/app/styles/liquid-glass-popup.css", "utf8");

test("G4-4: P7 to P10 are recorded and marked in the file", () => {
  for (const patch of ["P7", "P8", "P9", "P10"]) {
    assert.match(record, new RegExp(`\\*\\*${patch},`), `${patch} is recorded`);
    assert.ok(popup.includes(`osionos ${patch}`), `${patch} is marked`);
  }
});

test("P7: the popup injects no stylesheet; its CSS is the app's own file", () => {
  assert.ok(!/<style[\s>]/.test(code) && !code.includes("GlassStyles"));
  assert.ok(readFileSync("src/app/styles/global.css", "utf8").includes("liquid-glass-popup.css"));
});

test("P8: the jolt moves in tenth-of-a-pixel steps and rests below half a step", () => {
  assert.ok(popup.includes("Math.round(recoil.x * 32) / 32"));
  assert.equal(popup.match(/Math\.abs\(recoil\.x\) < 1 \/ 64/g)?.length, 2);
});

test("P9: the card under a menu is 82 % tint (78 % dark) over a 16 blur", () => {
  assert.match(popup, /const CARD = \{ tint: 0\.82, darkTint: 0\.78, dark: \[0, 0, 0\] as Rgb, blur: 16,/);
});

test("P10: only a growing popup, or one asking keys: 'play', keeps its motion on a key", () => {
  assert.ok(popup.includes("const snap = still || (now !== wasOpen && byKey && !grows && !keysPlay)"));
  assert.ok(popup.includes("createMorph(matchWidth, opening, from, keys === 'play')"));
});

test("G4-8: text on the frosted fallback panel stands 4.5:1 on every token set", () => {
  assert.match(css, /\[data-glass-popup\]\[data-glass-off\]\{background:var\(--osio-overlay-bg\)/);
  assert.match(readFileSync("src/app/styles/recipes.css", "utf8"), /--osio-overlay-bg: var\(--osio-bg-elevated\);/);
  const low = tokenSets.flatMap(({ name, mode, tokens }) => ["--osio-fg-default", "--osio-fg-muted"]
    .map((fg) => ({ where: `${name} ${mode} ${fg}`, ratio: leastContrast(tokens[fg], [tokens["--osio-bg-elevated"]]).ratio }))
    .filter((row) => row.ratio < 4.5));
  assert.equal(tokenSets.length >= 51, true, `${tokenSets.length} token sets`);
  assert.deepEqual(low.map((row) => `${row.where} ${row.ratio.toFixed(2)}`), []);
});

// G4-18h-4: menus, Select and Dropdown keep the upstream snap on a key; only the launcher plays.
test("G4-18h-4: a popup snaps on a key unless it asks keys: 'play', and only the launcher asks", () => {
  const pair = readFileSync("packages/osionos-ui/src/glass/GlassPopupPair.tsx", "utf8");
  assert.match(pair, /keys = "snap"/);
  assert.match(popup, /keys = 'snap'/);
  const askers: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) { if (entry.name !== "node_modules" && entry.name !== "vendor") walk(path); }
      else if (/\.tsx?$/.test(entry.name) && /keys:\s*["']play["']/.test(readFileSync(path, "utf8"))) askers.push(path);
    }
  };
  walk("src");
  walk("packages/osionos-ui/src");
  assert.deepEqual(askers, ["src/widgets/top-bar/ui/Launcher.tsx"]);
});

// G4-18i-2: a frame that echoes typing draws no glass, and never two such frames in a row.
test("P11: typed text reaches the screen before the glass's frame, recorded in VENDOR.md", () => {
  const engine = readFileSync(`${kit}/engine.ts`, "utf8");
  assert.ok(engine.includes("window.addEventListener('input', () => { typed = true }, { passive: true, capture: true })"));
  assert.ok(engine.includes("if (typed && !yielded) {"));
  assert.match(record, /\*\*P11, typing comes first\*\*/);
});

// G4-7a-3: the files edition gets the popup glass with motion on; reduced motion keeps the CSS panel.
test("G4-7a: popups glass in the files edition, never under reduced motion; a Button's lens stays small there", async () => {
  const { glassMotionReduced, glassSmallLens } = await import("../../packages/osionos-ui/src/glass/glassMaterial.ts");
  const provider = readFileSync("packages/osionos-ui/src/glass/GlassPopupProvider.tsx", "utf8");
  assert.match(provider, /const still = useGlassMotionReduced\(\);/);
  assert.doesNotMatch(provider, /useGlassSmallLens/);
  const host = globalThis as unknown as { window?: unknown; document?: unknown };
  const saved = { window: host.window, document: host.document };
  const look = (dataset: Record<string, string>, osReduces: boolean) => {
    host.window = { matchMedia: () => ({ matches: osReduces }) };
    host.document = { documentElement: { dataset } };
    return { reduced: glassMotionReduced(), small: glassSmallLens() };
  };
  try {
    assert.deepEqual(look({ osioFilesFrames: "" }, false), { reduced: false, small: true }, "files edition: popups glass, Buttons small");
    assert.deepEqual(look({ osioFilesFrames: "", motion: "reduce" }, false), { reduced: true, small: true });
    assert.deepEqual(look({}, true), { reduced: true, small: true }, "the OS's reduced motion");
    assert.deepEqual(look({ motion: "full" }, true), { reduced: false, small: false }, "the app's full motion wins");
  } finally {
    host.window = saved.window;
    host.document = saved.document;
  }
});

// P15 (owner report 2026-12-16): before the engine's first frame an item waited at opacity 1.
test("P15: a popup's rows wait at 0 until the glass writes its queue; a lost chunk falls back to the CSS overlay", () => {
  const rule = css.split("\n").find((line) => line.includes("--glass-in:clamp("));
  assert.ok(rule, "the item reveal rule is there");
  for (const name of ["--glass-gap", "--glass-fade"]) {
    for (const use of rule.match(new RegExp(`var\\(${name}[^)]*\\)`, "g")) ?? []) assert.match(use, /,/, `${use} has a fallback`);
  }
  assert.match(record, /\*\*P15,/);
  const provider = readFileSync("packages/osionos-ui/src/glass/GlassPopupProvider.tsx", "utf8");
  assert.match(provider, /\.catch\(\(\) => \(\{ default: GlassOff \}\)\)/);
  assert.match(provider, /content\.setAttribute\("data-glass-off", ""\)/);
  assert.match(provider, /requestIdleCallback\(\(\) => void loadPair\(\)/);
});
