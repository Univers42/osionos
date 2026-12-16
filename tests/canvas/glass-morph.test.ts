// The launcher's morph and the kit's clock (vendor/kit/VENDOR.md, P16 to P20): what each patch
// rests on, pinned. The shape itself is checked in a browser
// (tests/e2e/functional/launcherMorph.spec.mjs).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { CLOCK, MORPH, stepSpring } from "../../packages/osionos-ui/src/glass/vendor/kit/engine.ts";

const kit = "packages/osionos-ui/src/glass/vendor/kit";
const engine = readFileSync(`${kit}/engine.ts`, "utf8");
const popup = readFileSync(`${kit}/glass-popup.tsx`, "utf8");
const record = readFileSync(`${kit}/VENDOR.md`, "utf8");
const launcher = readFileSync("src/app/styles/launcher.css", "utf8");
const strip = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

/** Where a spring is after `seconds`, taken in steps of `step`. */
function after(seconds: number, step: number, tune: { omega: number; zeta: number }, target: number): { x: number; v: number } {
  const spring = { x: 0, v: 0 };
  for (let left = seconds; left > 1e-9; left -= step) stepSpring(spring, target, tune, Math.min(step, left));
  return spring;
}

test("P16 to P20 are recorded and marked where they change the kit", () => {
  for (const patch of ["P16", "P17", "P18", "P19", "P20"]) assert.match(record, new RegExp(`\\*\\*${patch},`), `${patch} is recorded`);
  for (const patch of ["P16", "P17", "P18", "P20"]) assert.ok(engine.includes(`osionos ${patch}`), `${patch} is marked in engine.ts`);
  for (const patch of ["P17", "P18", "P19"]) assert.ok(popup.includes(`osionos ${patch}`), `${patch} is marked in glass-popup.tsx`);
});

test("P16: one late step lands a spring where short steps would, for every tune the morph uses", () => {
  const tunes = [
    { omega: MORPH.openSpeed, zeta: MORPH.openDamping },
    { omega: MORPH.crossSpeed, zeta: MORPH.crossDamping },
    { omega: MORPH.calmSpeed, zeta: 1 },
    { omega: MORPH.closeSpeed, zeta: 1 },
    { omega: MORPH.swingSpeed, zeta: MORPH.swingDamping },
  ];
  for (const tune of tunes) {
    // Before either has come to rest (a spring at rest is snapped to its target).
    for (const seconds of [0.1, 0.2]) {
      const fine = after(seconds, 1 / 240, tune, 1);
      const late = after(seconds, CLOCK.maxStep, tune, 1);
      assert.ok(Math.abs(fine.x - late.x) < 1e-9, `x after ${seconds} s at omega ${tune.omega}, zeta ${tune.zeta}: ${fine.x} against ${late.x}`);
      assert.ok(Math.abs(fine.v - late.v) < 1e-7, `v after ${seconds} s at omega ${tune.omega}, zeta ${tune.zeta}`);
    }
  }
});

test("P16: a frame may take a tenth of a second of motion, in both loops, and upstream's 1/30 is gone from them", () => {
  assert.equal(CLOCK.maxStep, 1 / 10);
  const code = strip(engine);
  assert.equal(code.match(/Math\.min\(\(now - (?:last|coastedAt)\) \/ 1000, CLOCK\.maxStep\)/g)?.length, 2);
  assert.doesNotMatch(code, /\/ 1000, 1 \/ 30\)/);
});

test("P16: at upstream's cap a 70 ms frame plays the morph at under half speed; at ours it keeps time", () => {
  const tune = { omega: MORPH.openSpeed, zeta: MORPH.openDamping };
  const frames = 4;
  const frame = 0.07;
  const capped = (cap: number) => after(frames * Math.min(frame, cap), Math.min(frame, cap), tune, 1).x;
  const real = after(frames * frame, 1 / 240, tune, 1).x;
  assert.ok(Math.abs(capped(CLOCK.maxStep) - real) < 1e-9, "ours is where real time is");
  assert.ok(real - capped(1 / 30) > 0.02, `upstream's cap is behind after ${frames} frames: ${capped(1 / 30)} against ${real}`);
});

test("P17: a morph keeps the control's own corners on the way and grows where it is, its control not thrown", () => {
  assert.equal(MORPH.round, 0);
  assert.equal(MORPH.drop, 0);
  assert.equal(MORPH.kick, 0);
  // The corner while it grows: the control's (never more than the shape allows), upstream's half
  // circle only as far as `round` asks.
  assert.match(strip(popup), /const growing = lerp\(Math\.min\(body\.hx, body\.hy, hx, hy\), Math\.min\(hx, hy\), clamp\(MORPH\.round\)\)/);
  // No drop to make: its spring is at its end at once and does not keep the morph "moving".
  assert.match(strip(popup), /if \(!MORPH\.drop\) \{\s+drop\.x = goal\s+drop\.v = 0\s+\}\s+const m5 = !!MORPH\.drop && /);
});

test("P18: closing, the label is back once the surface is 30 % out, and the glass is in well before the panel's ceiling", () => {
  assert.equal(MORPH.labelBack, 0.3);
  // The close's own spring, to the kit's "shut" (0.4 % out): its time, against the 600 ms at which
  // the panel is taken away whatever the glass has done (atoms/glassPopupSlot.ts).
  const spring = { x: 1, v: 0 };
  let seconds = 0;
  while (spring.x >= 0.004 && seconds < 5) { stepSpring(spring, 0, { omega: MORPH.closeSpeed, zeta: 1 }, 1 / 240); seconds += 1 / 240; }
  assert.match(readFileSync("packages/osionos-ui/src/atoms/glassPopupSlot.ts", "utf8"), /SETTLE_CEILING_MS = 600;/);
  assert.ok(seconds <= 0.4, `shut after ${seconds.toFixed(3)} s: two tenth-of-a-second frames of room under the ceiling`);
  const code = strip(popup);
  // One reading of the value for the flag and for the label's own fade (K5, finding on the two clamps).
  assert.match(code, /const labelBack = \(\) => clamp\(MORPH\.labelBack, 0, 0\.9\)/);
  assert.match(code, /const labelled = !isOpen\(\) && open\.x < Math\.max\(0\.004, morphs \? labelBack\(\) : 0\)/);
  assert.match(code, /const back = isOpen\(\) \? 0 : labelBack\(\)/);
  assert.match(code, /if \(morphs && labelled && !wasLabelled\) setLabel\('in'\)/);
});

test("P19: the kit publishes the morph's box and the launcher cuts its panel to it, with the kit's progress as the fallback", () => {
  for (const side of ["top", "right", "bottom", "left", "round"]) {
    assert.ok(popup.includes(`'--glass-box-${side}'`), `the kit writes --glass-box-${side}`);
    assert.ok(launcher.includes(`var(--glass-box-${side}, `), `the launcher reads --glass-box-${side} with a fallback`);
  }
  // Removed at rest (the rest value of `set` is the value itself), so the fallback stands there:
  // by a draw that finds the morph rested, and by the step that settles it, open or shut (K5-3).
  const code = strip(popup);
  assert.match(code, /set\(content, name, box \? `\$\{box\[i\]\.toFixed\(1\)\}px` : '', ''\)/);
  assert.match(code, /if \(!moving\) clearBox\(\)/);
  assert.match(code, /drop\.x = drop\.v = 0\s+clearBox\(\)/);
});

test("P20: the glass is clear for the first 15 % of the follow, and the card by the time the content is fully in (K5-2)", () => {
  assert.equal(MORPH.frostFrom, 0.15);
  assert.equal(MORPH.frostTo, 0.75);
  assert.ok(MORPH.frostTo <= MORPH.contentFade, "the text is never fully in over a card that is not");
});

test("K5-9: a whole morph lands in the same place in steps of 1/60 s and of 1/10 s, settled both ways", () => {
  // The morph's own timeline: the surface waits `openDelay`, then every spring runs to rest.
  const run = (step: number) => {
    const springs = { open: { x: 0, v: 0 }, cross: { x: 0, v: 0 }, calm: { x: 0, v: 0 } };
    let waited = 0;
    let moving = true;
    let seconds = 0;
    while (moving && seconds < 10) {
      seconds += step;
      if (waited < MORPH.openDelay) { waited += step; continue; }
      const a = stepSpring(springs.open, 1, { omega: MORPH.openSpeed, zeta: MORPH.openDamping }, step);
      const b = stepSpring(springs.cross, 1, { omega: MORPH.crossSpeed, zeta: MORPH.crossDamping }, step);
      const c = stepSpring(springs.calm, 1, { omega: MORPH.calmSpeed, zeta: 1 }, step);
      moving = a || b || c;
    }
    return { springs, moving, seconds };
  };
  const [fine, late] = [run(1 / 60), run(CLOCK.maxStep)];
  assert.equal(fine.moving, false, "settled in fine steps");
  assert.equal(late.moving, false, "settled in late steps");
  for (const name of ["open", "cross", "calm"] as const) assert.ok(Math.abs(fine.springs[name].x - late.springs[name].x) < 1e-3, name);
  // The late run is not slower in real time: it rests within two of its steps of the fine one.
  assert.ok(late.seconds - fine.seconds <= 2 * CLOCK.maxStep, `${late.seconds} s against ${fine.seconds} s`);
});

test("K5-1: the record says which renderer's clock changed and which did not", () => {
  assert.match(record, /Scope: this\s+engine's two loops only/);
  assert.match(record, /`\.\.\/runtime\.ts`/);
  assert.match(readFileSync("packages/osionos-ui/src/glass/vendor/runtime.ts", "utf8"), /\/ 1000, 1 \/ 30\)/, "the older renderer still caps at 1/30");
});
