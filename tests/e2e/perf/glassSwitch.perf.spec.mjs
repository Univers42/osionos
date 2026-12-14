// The Liquid Glass switch against the CSS switch it draws over (devil S-15–S-17 and the re-ruling
// of S-15a, 2026-12-14). Each case alternates the two looks sample by sample (material on,
// material off), so a busy neighbour slows both alike, and is measured twice, each look judged
// on its better run. A section's switches must show within 20 ms of the CSS switch (p95 and
// median); forty turn to glass a few per frame and are judged on the whole swap (p95 200 ms,
// median 150 ms) and on no frame marking a switch painted in a state it is not in. Nothing may
// add a long animation frame over 50 ms the CSS run lacks; a pointer sweep keeps a 20 ms frame
// p95; idle does nothing at all. Past 40 switches the rest keep the CSS switch.
//
// Caveat: headless Chromium renders WebGL2 in software (SwiftShader), so every glass figure is an
// upper bound on a GPU run. "Painted" is data-glass-painted, set when the canvas has copied a
// frame; switches outside the viewport never paint and are not waited for. The memory figure
// counts the canvases' backing stores (three per switch, 4 bytes a device pixel) and the JS heap
// after a collection (it moved between 13 and 151 KB a switch across runs), not GPU textures
// (two per switch, the size of a layer).

import { expect, test } from "@playwright/test";

import { PERF_USE, bootApp, measureToPaint, summarize, writeReport } from "./perfHarness.mjs";

test.use({ ...PERF_USE, viewport: { width: 1440, height: 900 } });

const SPEC = "glassSwitch";
const HEADROOM_MS = 20;
const LONG_FRAME_MS = 50;
const RUNS = 20;
const LOOKS = ["css", "glass"];
const GRID = "[data-perf-toggles]";
const FORTY_P95_MS = 200;
const FORTY_MEDIAN_MS = 150;

/**
 * From now on, checks on every animation frame that each switch marked painted is marked with the
 * state it is in (data-glass-painted "on"/"off" against aria-checked); readTruth returns the lies.
 */
const watchTruth = (page) =>
  page.evaluate(() => {
    const truth = { frames: 0, lies: [] };
    globalThis.__truth = truth;
    const check = () => {
      truth.frames += 1;
      for (const button of document.querySelectorAll('button[role="switch"][data-glass-painted]')) {
        const state = button.getAttribute("aria-checked") === "true" ? "on" : "off";
        if (button.getAttribute("data-glass-painted") !== state && truth.lies.length < 5) truth.lies.push(`${button.getAttribute("aria-label")}: painted ${button.getAttribute("data-glass-painted")}, is ${state}`);
      }
      if (!truth.stopped) requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
const readTruth = (page) =>
  page.evaluate(() => {
    globalThis.__truth.stopped = true;
    return { frames: globalThis.__truth.frames, lies: globalThis.__truth.lies };
  });

const wear = (page, look) =>
  page.evaluate((on) => {
    if (on) document.documentElement.dataset.material = "liquid-glass";
    else delete document.documentElement.dataset.material;
  }, look === "glass");

/** Counts every requestAnimationFrame callback and every canvas copy, from page start. */
const COUNT_WORK = () => {
  const work = { frames: 0, copies: 0, loaf: [] };
  globalThis.__work = work;
  const raf = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.requestAnimationFrame = (callback) =>
    raf((now) => {
      work.frames += 1;
      callback(now);
    });
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function drawImage(...args) {
    if (this.canvas.hasAttribute?.("data-glass-switch")) work.copies += 1;
    return draw.apply(this, args);
  };
  try {
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => work.loaf.push(entry.duration))).observe({ type: "long-animation-frame", buffered: false });
  } catch {
    work.loaf = null;
  }
};

async function boot(page) {
  await page.addInitScript(COUNT_WORK);
  await bootApp(page);
  // The perf build boots on a seeded look, not the first-visit one: wear the material by attribute.
  await wear(page, "glass");
  const webgl2 = await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2")));
  expect(webgl2, "this run needs WebGL2: without it every glass figure is the CSS switch's").toBe(true);
}

const worstLoaf = (page) => page.evaluate(() => (globalThis.__work.loaf ? Math.max(0, ...globalThis.__work.loaf.splice(0)) : null));

/** Alternates the looks for `RUNS` samples each (after 3 warm-ups each); returns per look {stats, worstLoaf}. */
async function alternate(page, sample) {
  const samples = { css: [], glass: [] };
  const loaf = { css: 0, glass: 0 };
  for (let index = 0; index < RUNS + 3; index += 1) {
    for (const look of LOOKS) {
      // Wearing the material mounts every canvas: let that settle before the sample, so its
      // long frame is not charged to the case.
      await wear(page, look);
      await page.waitForTimeout(400);
      await worstLoaf(page);
      const elapsed = await sample(look);
      const worst = (await worstLoaf(page)) ?? 0;
      if (index >= 3) {
        samples[look].push(elapsed);
        loaf[look] = Math.max(loaf[look], worst);
      }
    }
  }
  return Object.fromEntries(LOOKS.map((look) => [look, { stats: summarize(samples[look]), worstLoaf: loaf[look] }]));
}

/**
 * Measures twice and keeps each look's better figures: a run disturbed by a busy neighbour or a
 * collection reads slower, never faster (the rule of liquidGlass.perf.spec.mjs). Load average
 * 29 on 20 cores from other gates put 56 ms long frames in both looks of one run.
 */
async function bestOfTwo(page, sample) {
  const runs = [await alternate(page, sample), await alternate(page, sample)];
  const best = (look) => {
    const [a, b] = runs.map((run) => run[look]);
    return { stats: { ...a.stats, median: Math.min(a.stats.median, b.stats.median), p95: Math.min(a.stats.p95, b.stats.p95) }, worstLoaf: Math.min(a.worstLoaf, b.worstLoaf), runs: [a, b] };
  };
  return Object.fromEntries(LOOKS.map((look) => [look, best(look)]));
}

function judge(name, runs) {
  writeReport(SPEC, name, runs);
  const { css, glass } = runs;
  console.log(`\n=== ${SPEC} / ${name}: css median ${css.stats.median.toFixed(1)} p95 ${css.stats.p95.toFixed(1)}, glass median ${glass.stats.median.toFixed(1)} p95 ${glass.stats.p95.toFixed(1)} ms; worst LoAF css ${css.worstLoaf} glass ${glass.worstLoaf}`);
  expect(glass.stats.p95, `${name}: glass p95 vs css p95 + ${HEADROOM_MS}`).toBeLessThanOrEqual(css.stats.p95 + HEADROOM_MS);
  expect(glass.stats.median - css.stats.median, `${name}: glass median over css`).toBeLessThanOrEqual(HEADROOM_MS);
  if (glass.worstLoaf > LONG_FRAME_MS) expect(glass.worstLoaf, `${name}: a long frame the CSS run lacks`).toBeLessThanOrEqual(Math.max(LONG_FRAME_MS, css.worstLoaf));
}

/** Time from the mount to the frame where every switch shows its look: under glass, every one painted. */
const mountTime = (page, count) => (look) =>
  page.evaluate(
    ({ count, glass, grid }) =>
      new Promise((resolve, reject) => {
        const start = performance.now();
        const unmount = globalThis.__perfMountToggles(count);
        let frames = 0;
        const tick = () => {
          frames += 1;
          const switches = document.querySelectorAll(`${grid} [role="switch"]`);
          const ready = switches.length === count && (!glass || [...switches].every((one) => one.hasAttribute("data-glass-painted")));
          if (frames >= 2 && ready) {
            const elapsed = performance.now() - start;
            unmount();
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(elapsed)));
          } else if (frames > 600) {
            unmount();
            reject(new Error(`${count} switches not ${glass ? "painted" : "shown"} within 600 frames`));
          } else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    { count, glass: look === "glass", grid: GRID },
  );

test("showing the Privacy section's switches (a) and a page of 40 (a)", async ({ page }) => {
  test.setTimeout(300_000);
  await boot(page);
  await page.getByRole("tab", { name: "Settings", exact: true }).first().click();
  const nav = page.getByRole("navigation", { name: "Settings sections" });
  const privacy = nav.getByRole("button", { name: "Privacy", exact: true });
  const away = nav.getByRole("button", { name: "Motion", exact: true });
  const section = await bestOfTwo(page, (look) =>
    measureToPaint(page, () => privacy.click(), {
      runs: 1,
      warmups: 0,
      startEvent: "click",
      until: { selector: '[role="switch"][aria-label="Show my view history"]', absent: look === "glass" ? '[role="switch"]:not([data-glass-painted])' : undefined },
      before: () => away.click(),
    }).then((stats) => stats.median),
  );
  judge("privacySection", section);
  // The cap counts every glass switch on the page: leave Privacy's five before mounting forty.
  await away.click();
  // Forty switches turn to glass a few per frame (the renderer's 8 ms budget), each showing the
  // CSS switch until then: judged on the whole swap's time and on every frame telling the truth
  // (devil re-ruling 2026-12-14, conditions 2-3), not on the CSS switch's +20 ms.
  await watchTruth(page);
  const forty = await bestOfTwo(page, mountTime(page, 40));
  writeReport(SPEC, "forty", forty);
  console.log(`\n=== ${SPEC} / forty: css median ${forty.css.stats.median.toFixed(1)} p95 ${forty.css.stats.p95.toFixed(1)}, glass median ${forty.glass.stats.median.toFixed(1)} p95 ${forty.glass.stats.p95.toFixed(1)} ms; worst LoAF css ${forty.css.worstLoaf} glass ${forty.glass.worstLoaf}`);
  expect(forty.glass.stats.p95, "forty: every switch painted, p95").toBeLessThanOrEqual(FORTY_P95_MS);
  expect(forty.glass.stats.median, "forty: every switch painted, median").toBeLessThanOrEqual(FORTY_MEDIAN_MS);
  if (forty.glass.worstLoaf > LONG_FRAME_MS) expect(forty.glass.worstLoaf, "forty: a long frame the CSS run lacks").toBeLessThanOrEqual(Math.max(LONG_FRAME_MS, forty.css.worstLoaf));
  expect(await readTruth(page), "frames where a switch was marked painted in a state it is not in").toEqual({ frames: expect.any(Number), lies: [] });
});

test("a click to the painted frame (b), a pointer sweep and a scroll (c), and idle (d)", async ({ page }) => {
  test.setTimeout(300_000);
  await boot(page);
  const unmount = await page.evaluateHandle(() => globalThis.__perfMountToggles(40));
  const first = page.locator(`${GRID} [role="switch"]`).first();
  await expect(page.locator(`${GRID} [role="switch"]:not([data-glass-painted])`)).toHaveCount(0);

  judge("click", await bestOfTwo(page, () => measureToPaint(page, () => first.click(), { runs: 1, warmups: 0, startEvent: "click" }).then((stats) => stats.median)));

  await wear(page, "glass");
  await expect(page.locator(`${GRID} [role="switch"]:not([data-glass-painted])`)).toHaveCount(0);
  await page.evaluate(() => {
    const gaps = [];
    let last = performance.now();
    const tick = (now) => {
      gaps.push(now - last);
      last = now;
      if (globalThis.__sweep.live) requestAnimationFrame(tick);
    };
    globalThis.__sweep = { gaps, live: true };
    requestAnimationFrame(tick);
  });
  const grid = await page.locator(GRID).boundingBox();
  for (let step = 0; step < 120; step += 1) await page.mouse.move(grid.x + ((step * 7) % grid.width), grid.y + ((step * 13) % grid.height));
  await page.mouse.wheel(0, 240);
  await page.waitForTimeout(300);
  const gaps = await page.evaluate(() => {
    globalThis.__sweep.live = false;
    return globalThis.__sweep.gaps.slice(1);
  });
  const sweep = summarize(gaps);
  writeReport(SPEC, "sweep", { frames: sweep });
  console.log(`\n=== ${SPEC} / sweep: frame median ${sweep.median.toFixed(1)} p95 ${sweep.p95.toFixed(1)} ms over ${sweep.n} frames`);
  expect(sweep.p95, "pointer sweep + scroll: frame p95").toBeLessThanOrEqual(20);

  // Idle: once settled, glass asks for no frame and copies nothing more than the CSS switch does.
  const idle = {};
  for (const look of LOOKS) {
    await wear(page, look);
    await page.mouse.move(4, 896);
    await page.waitForTimeout(1500);
    const before = await page.evaluate(() => ({ ...globalThis.__work, loaf: undefined }));
    await page.waitForTimeout(2000);
    const after = await page.evaluate(() => ({ ...globalThis.__work, loaf: undefined }));
    idle[look] = { frames: after.frames - before.frames, copies: after.copies - before.copies };
  }
  writeReport(SPEC, "idle", idle);
  console.log(`\n=== ${SPEC} / idle 2 s: ${JSON.stringify(idle)}`);
  expect(idle.glass.copies, "idle: no canvas copy").toBe(0);
  expect(idle.glass.frames, "idle: no frame the CSS switch does not ask for").toBeLessThanOrEqual(idle.css.frames);
  await unmount.evaluate((stop) => stop());
});

test("under reduced motion, a click during a forty-switch mount never leaves a switch marked in its old state (re-ruling 5)", async ({ page }) => {
  await boot(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  for (let round = 0; round < 5; round += 1) {
    await watchTruth(page);
    const unmount = await page.evaluateHandle(() => globalThis.__perfMountToggles(40));
    // Click while the swap is under way: the first switch already painted, the rest still queued.
    await page.waitForFunction((grid) => document.querySelector(`${grid} [role="switch"][data-glass-painted]`), GRID);
    await page.locator(`${GRID} [role="switch"][data-glass-painted]`).first().click();
    await expect(page.locator(`${GRID} [role="switch"]:not([data-glass-painted])`)).toHaveCount(0);
    await page.waitForTimeout(200);
    const truth = await readTruth(page);
    expect(truth.frames, "frames watched").toBeGreaterThan(3);
    expect(truth.lies, `round ${round}`).toEqual([]);
    await unmount.evaluate((stop) => stop());
  }
});

test("past 40 switches the rest keep the CSS switch, and what each glass one holds (S-17)", async ({ page }) => {
  await boot(page);
  const heap = async () => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("HeapProfiler.collectGarbage");
    return (await cdp.send("Runtime.getHeapUsage")).usedSize;
  };
  // A first switch loads the chunk and starts the renderer; the heap is read from there.
  const warm = await page.evaluateHandle(() => globalThis.__perfMountToggles(1));
  await expect(page.locator(`${GRID} [role="switch"][data-glass-painted]`)).toHaveCount(1);
  await warm.evaluate((stop) => stop());
  const heapBefore = await heap();
  const unmount = await page.evaluateHandle(() => globalThis.__perfMountToggles(50));
  await expect.poll(() => page.locator(`${GRID} [role="switch"][data-glass-painted]`).count()).toBe(40);
  await page.waitForTimeout(500);
  expect(await page.locator(`${GRID} canvas[data-glass-switch]`).count()).toBe(40);
  const heapAfter = await heap();
  const store = await page.evaluate((grid) => [...document.querySelectorAll(`${grid} canvas[data-glass-switch]`)].reduce((sum, canvas) => sum + canvas.width * canvas.height * 4 * 3, 0), GRID);
  const perSwitch = { canvasBytes: Math.round(store / 40), heapBytes: Math.round((heapAfter - heapBefore) / 50) };
  writeReport(SPEC, "memory", perSwitch);
  console.log(`\n=== ${SPEC} / memory per switch: ${JSON.stringify(perSwitch)}`);
  await unmount.evaluate((stop) => stop());
});
