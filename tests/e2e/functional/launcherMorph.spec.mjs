// The search field's morph into its results, in the liquid glass (vendor/kit/VENDOR.md, P16 to
// P20; ruling "glass kit 5", 2026-12-16, K5-3 to K5-7): one rounded box that grows where the
// field is, the panel cut to that box and not to a clock of its own, and a field that has its
// label back before the glass has finished landing. The times are the perf spec's
// (tests/e2e/perf/launcherMorph.perf.spec.mjs).
//
// Caveat: headless Chromium draws WebGL2 in software, a few frames a second. The checks read what
// the kit publishes on each of its frames, so they hold at any frame rate; they say nothing about
// how the motion looks at speed, which is the owner's machines' to show. "Slow frames" here is a
// 4x CPU throttle on top of that, not a measured frame rate.

import { expect, test } from "@playwright/test";

const pill = (page) => page.getByTestId("launcher-trigger");
const dialog = (page) => page.locator('.osio-launcher-panel[role="dialog"]');
const BLEED = 48;
const SIDES = ["top", "right", "bottom", "left", "round"];

/** Records, on every animation frame until `stop()`, what the kit has published on the panel and the field. */
const WATCH = () => {
  const rows = [];
  let on = true;
  const px = (style, name) => { const value = style.getPropertyValue(name); return value === "" ? null : parseFloat(value); };
  const tick = () => {
    const panel = document.querySelector(".osio-launcher-panel");
    const host = document.querySelector('[data-testid="launcher-trigger"]');
    const style = panel?.style;
    const rect = panel?.getBoundingClientRect();
    rows.push({
      at: performance.now(),
      panel: Boolean(panel),
      ending: Boolean(panel?.hasAttribute("data-ending-style")),
      top: rect ? rect.top : 0,
      height: rect ? rect.height : 0,
      box: style ? ["top", "right", "bottom", "left", "round"].map((side) => px(style, `--glass-box-${side}`)) : null,
      out: style ? px(style, "--glass-out") : null,
      clip: panel ? getComputedStyle(panel).clipPath : "",
      label: host.dataset.glassLabel ?? null,
      draws: globalThis.__glDraws ?? 0,
      labelSeen: getComputedStyle(document.getElementById("osio-launcher-label")).visibility === "visible",
      morphing: "glassMorphing" in host.dataset,
    });
    if (on) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  globalThis.__morphWatch = { rows, stop: () => { on = false; return rows; } };
};
const stopWatch = (page) => page.evaluate(() => globalThis.__morphWatch.stop());
const published = (row) => Boolean(row.box?.some((value) => value !== null));
/**
 * `inset(a b c d round r)` as [top, right, bottom, left], by the shorthand's own rules. A side
 * written from a percentage keeps it when computed (`calc(0% - 48px)` at rest): read as its pixels.
 */
function insets(clip) {
  const flat = clip.replace(/calc\(0% ([-+]) ([\d.]+)px\)/g, (_, sign, px) => `${sign === "-" ? "-" : ""}${px}px`);
  const sides = flat.replace(/^inset\(/, "").replace(/\s*round.*$/, "").replace(/\)$/, "").trim().split(/\s+/).map(parseFloat);
  const [top, right = top, bottom = top, left = right] = sides;
  return [top, right, bottom, left];
}

/** Counts the page's GL draws: the glass draws while it moves and not at rest. */
const COUNT_DRAWS = () => {
  globalThis.__glDraws = 0;
  for (const name of ["drawArrays", "drawElements"]) {
    const draw = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function counted(...args) { globalThis.__glDraws += 1; return draw.apply(this, args); };
  }
};

async function wearGlass(page) {
  await page.addInitScript(COUNT_DRAWS);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(pill(page)).toBeVisible({ timeout: 60_000 });
  await page.evaluate(() => {
    document.documentElement.dataset.material = "liquid-glass";
    document.documentElement.dataset.glassControls = "refracting";
  });
  // The field's own glass has drawn: the popup's motion starts from it.
  await expect(pill(page).locator("canvas").first()).toBeAttached({ timeout: 30_000 });
  await page.waitForTimeout(800);
}

const atRest = (page) => page.evaluate(() => {
  const panel = document.querySelector(".osio-launcher-panel");
  return Boolean(panel) && panel.style.getPropertyValue("--glass-out") === "1.000" && panel.style.getPropertyValue("--glass-box-bottom") === "";
});

async function openResults(page) {
  await pill(page).click();
  await page.evaluate(WATCH);
  await page.keyboard.type("p");
  await expect(dialog(page)).toHaveAttribute("data-glass-popup", "", { timeout: 15_000 });
  // At rest the kit takes its box back: the last thing an opening does.
  await expect.poll(() => atRest(page), { timeout: 20_000 }).toBe(true);
}

async function closeByPointer(page) {
  await page.evaluate(WATCH);
  await page.mouse.click(700, 700);
  await expect(dialog(page)).toHaveCount(0, { timeout: 15_000 });
  return stopWatch(page);
}

/**
 * K5-3: the box is gone within two frames of the glass's last moving one, so it never sits at rest
 * with it. The glass's last draw is its last moving frame: at rest it draws nothing.
 *
 * Caveat: the count is of every draw on the page, so a draw by another glass surface after the
 * morph has ended would let a box that outlived the morph by that long pass. The rest check after
 * it (no box on a still panel) is what bounds that.
 */
function expectBoxGone(rows, what) {
  const lastBox = rows.findLastIndex(published);
  const lastDraw = rows.findLastIndex((row, i) => i > 0 && row.draws !== rows[i - 1].draws);
  expect(lastBox, `${what}: frames with a published box`).toBeGreaterThanOrEqual(0);
  expect(lastDraw, `${what}: frames the glass drew on`).toBeGreaterThanOrEqual(0);
  expect(lastBox, `${what}: the last frame with a box, against the glass's last moving frame (${lastDraw})`).toBeLessThanOrEqual(lastDraw + 2);
}

for (const slow of [false, true]) {
  test(`opening${slow ? " on slow frames" : ""}, the glass is one rounded box that grows where the field is, and the panel is cut to it`, async ({ page }) => {
    await wearGlass(page);
    if (slow) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const field = await pill(page).boundingBox();
    await openResults(page);
    await page.waitForTimeout(400);
    const rows = await stopWatch(page);
    const radius = await dialog(page).evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
    const moving = rows.filter((row) => row.box && row.box[2] !== null);
    expect(moving.length, "frames on which the kit published its box").toBeGreaterThanOrEqual(2);
    const roundest = Math.max(field.height / 2, radius) + 1;
    for (const [index, row] of moving.entries()) {
      const [top, right, bottom, left, round] = row.box;
      expect(round, `frame ${index}: the corner stays between the field's and the panel's (no dome, K5-4)`).toBeLessThanOrEqual(roundest);
      expect(Math.abs(top), `frame ${index}: the top edge holds still (K5-5)`).toBeLessThanOrEqual(1);
      expect(row.top + top, `frame ${index}: the glass stays inside the window (K5-4)`).toBeGreaterThanOrEqual(0);
      // The cut is the kit's box, let out by the shadow's bleed as the content comes in.
      const edge = -BLEED * (row.out ?? 0);
      const cut = insets(row.clip);
      for (const [side, value] of [top, right, bottom, left].entries()) expect(Math.abs(cut[side] - (value + edge)), `frame ${index}, ${SIDES[side]}: cut ${row.clip} against box ${row.box}`).toBeLessThanOrEqual(0.6);
    }
    // It grows: the last box published is lower than the first.
    expect(moving.at(-1).box[2]).toBeLessThan(moving[0].box[2]);
    expectBoxGone(rows, "after the open");
    expect(published(rows.at(-1)), "a box on the panel at rest").toBe(false);
    // At rest the whole panel shows, shadow room included.
    const restClip = await dialog(page).evaluate((el) => getComputedStyle(el).clipPath);
    for (const side of insets(restClip)) expect(side, restClip).toBeCloseTo(-BLEED, 0);

    const closing = await closeByPointer(page);
    for (const row of closing.filter(published)) {
      expect(row.box[4], "closing: no dome either").toBeLessThanOrEqual(roundest);
      expect(Math.abs(row.box[0]), "closing: the top edge holds still").toBeLessThanOrEqual(1);
    }
    expectBoxGone(closing, "after the close");
    // The panel leaves with its box; nothing of it is left on a later panel.
    await pill(page).click();
    await expect(dialog(page)).toBeVisible();
    expect(await dialog(page).evaluate((el) => ["top", "right", "bottom", "left", "round"].map((side) => el.style.getPropertyValue(`--glass-box-${side}`)).join(""))).toBe("");
  });
}

test("closing, the field has its label back while the glass is still on its way in", async ({ page }) => {
  await wearGlass(page);
  await openResults(page);
  await stopWatch(page);
  const rows = await closeByPointer(page);
  const back = rows.findIndex((row) => row.label === "in");
  expect(back, "a frame on which the label was told to come back").toBeGreaterThanOrEqual(0);
  const then = rows[back];
  expect(then.panel, "the panel is still there when the label comes back").toBe(true);
  const field = await pill(page).boundingBox();
  expect(then.height - field.height - then.box[2], "px of glass still out of the field when the label comes back").toBeGreaterThanOrEqual(2);
  await expect(page.locator("#osio-launcher-label")).toBeVisible();
  await expect(pill(page)).not.toHaveAttribute("data-glass-morphing");
});

for (const far of [0.8, 0.15]) {
  test(`K5-6: reopened on its way in (asked at ${far * 100} % out), the label does not show over the results and is not left hidden after`, async ({ page }) => {
    await wearGlass(page);
    await openResults(page);
    await stopWatch(page);
    // The reopen happens inside the page, on the frame the glass crosses the mark: a test's own
    // round trip would land anywhere in the close.
    await page.evaluate((mark) => {
      const full = (() => { const panel = document.querySelector(".osio-launcher-panel"); return panel.getBoundingClientRect().height - document.querySelector('[data-testid="launcher-trigger"]').getBoundingClientRect().height; })();
      globalThis.__reopened = null;
      const tick = () => {
        const panel = document.querySelector(".osio-launcher-panel");
        const bottom = panel ? parseFloat(panel.style.getPropertyValue("--glass-box-bottom")) : Number.NaN;
        if (panel?.hasAttribute("data-ending-style") && bottom >= full * (1 - mark)) {
          globalThis.__reopened = { at: performance.now(), out: 1 - bottom / full };
          document.querySelector('[data-testid="launcher-trigger"]').click();
          // The query again on the next frame, as React sees a typed letter.
          requestAnimationFrame(() => {
            const input = document.querySelector('.osio-launcher-panel input[name="search-pages-or-run"]');
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "p");
            input.dispatchEvent(new Event("input", { bubbles: true }));
          });
          return;
        }
        if (panel) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, far);
    await page.evaluate(WATCH);
    await page.mouse.click(700, 700);
    await expect.poll(() => page.evaluate(() => globalThis.__reopened), { timeout: 10_000 }).not.toBeNull();
    const reopened = await page.evaluate(() => globalThis.__reopened);
    await expect.poll(() => atRest(page), { timeout: 20_000 }).toBe(true);
    const rows = await stopWatch(page);
    console.log(`reopened with the glass ${(reopened.out * 100).toFixed(0)} % out`);
    // From the first frame the results are asked for again, the field's label is not on screen,
    // and the kit lets go of the one it was bringing back.
    const again = rows.findIndex((row) => row.at > reopened.at && row.panel && !row.ending);
    expect(again, "a frame of the reopened panel").toBeGreaterThanOrEqual(0);
    for (const row of rows.slice(again)) expect(row.labelSeen, "the label on screen over the open results").toBe(false);
    expect(rows.at(-1).label, "the kit's own label state once the results are back").toBeNull();
    await expect(page.locator("#osio-launcher-label")).toBeHidden();
    // And a full close after it leaves the field as it was.
    await closeByPointer(page);
    await expect(page.locator("#osio-launcher-label")).toBeVisible();
    await expect(pill(page)).not.toHaveAttribute("data-glass-morphing");
    expect(Number(await pill(page).evaluate((el) => el.style.getPropertyValue("--glass-label") || "1"))).toBe(1);
  });
}

for (const [name, reduce] of [["the app's reduced motion", (page) => page.evaluate(() => { document.documentElement.dataset.motion = "reduce"; })], ["the system's reduced motion", (page) => page.emulateMedia({ reducedMotion: "reduce" })]]) {
  test(`K5-7: with ${name} the results are there at once, uncut, and the kit publishes no box`, async ({ page }) => {
    await wearGlass(page);
    await reduce(page);
    await page.waitForTimeout(300);
    await pill(page).click();
    await page.evaluate(WATCH);
    await page.keyboard.type("p");
    const first = dialog(page).locator("[data-glass-list] [role=option]").first();
    await expect(first).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(500);
    const rows = await stopWatch(page);
    expect(rows.filter(published).length, "frames with a published box").toBe(0);
    // Nothing of the panel is cut away: no cut at all, or the whole panel with its shadow room.
    const clip = await dialog(page).evaluate((el) => getComputedStyle(el).clipPath);
    if (clip !== "none") for (const side of insets(clip)) expect(side, clip).toBeLessThanOrEqual(0);
    // The first row is what a click at its middle reaches.
    const reached = await first.evaluate((el) => { const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return Boolean(hit && (hit === el || el.contains(hit))); });
    expect(reached).toBe(true);
    expect(Number(await dialog(page).locator("[data-glass-list]").evaluate((el) => getComputedStyle(el).opacity))).toBe(1);
  });
}
