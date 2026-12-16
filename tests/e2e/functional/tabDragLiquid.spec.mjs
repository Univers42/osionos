// The liquid half of tab dragging, under the Liquid Glass look: the landing mark flows from gap to
// gap and stretches the way it travels, sits exactly in the gap on a scrolled strip, a landed tab
// settles and keeps nothing on it afterwards, and the pane drop area follows the pointer with a
// light that costs no render. Each test is one condition of the ruling (LL-n).
// Caveat: the drag is synthetic (support/tabDrag.mjs says what that leaves out); React commits
// are counted through the devtools hook, which sees every root's commit, not one pane's.

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { dragEventAt, endDrag, restingPoint, startDrag, strip, stripTabIds } from "../support/tabDrag.mjs";

async function seed(page) {
  await page.route("**/*", (route) => (route.request().method() === "GET" ? route.fallback() : route.abort()));
  await page.addInitScript(() => {
    if (sessionStorage.getItem("liquid-seeded")) return;
    sessionStorage.setItem("liquid-seeded", "1");
    localStorage.setItem("osionos:theme-mode", "light");
    localStorage.setItem("osionos:default-look", "liquid-glass");
  });
}

async function openTabs(page, baseURL, count) {
  await openFreshPage(page, baseURL);
  await expect(page.locator("html")).toHaveAttribute("data-material", "liquid-glass");
  while ((await stripTabIds(page)).length < count) {
    const before = (await stripTabIds(page)).length;
    await page.getByRole("button", { name: /New page/i }).first().click();
    await expect.poll(async () => (await stripTabIds(page)).length).toBe(before + 1);
  }
  return stripTabIds(page);
}

const slot = (page) => strip(page).locator(".osio-tab-slot");

/** Which way the mark last travelled, and how many of its edges are still gliding. */
const slotMotion = (page) =>
  slot(page).evaluate((mark) => ({
    travel: mark.dataset.slotTravel ?? null,
    gliding: mark.getAnimations().filter((motion) => ["left", "right"].includes(motion.transitionProperty)).length,
  }));

const stripAtRest = (page) => expect.poll(() => strip(page).evaluate((list) => list.getAnimations({ subtree: true }).length)).toBe(0);

test.describe("liquid tab dragging", () => {
  test("LL-3/4/10: the mark opens in place at drag start, then stretches forward and back as the gap moves", async ({ page, baseURL }) => {
    await seed(page);
    const [first] = await openTabs(page, baseURL, 5);
    await startDrag(page, first);
    await expect(strip(page).locator("[data-drag-lift]")).toHaveCount(0);
    // The gap opens where the carried tab was, in place: it does not glide in from the strip's start.
    expect(await slotMotion(page)).toEqual({ travel: null, gliding: 0 });

    const near = await restingPoint(page, 2, 0.2);
    await dragEventAt(page, "dragover", near.x, near.y);
    expect((await slotMotion(page)).travel).toBe("forward");
    await stripAtRest(page);

    const far = await restingPoint(page, 4, 0.2);
    await dragEventAt(page, "dragover", far.x, far.y);
    const forward = await slotMotion(page);
    expect(forward.travel).toBe("forward");
    expect(forward.gliding).toBe(2);

    await stripAtRest(page);
    await dragEventAt(page, "dragover", near.x, near.y);
    expect((await slotMotion(page)).travel).toBe("back");
    await endDrag(page);
    await expect(slot(page)).toHaveCount(0);
  });

  test("LL-2: on a narrow window scrolled to its end, the mark fills the gap to within 2px", async ({ page, baseURL }) => {
    // Wider than the phone layout (767px), which has no tab strip.
    await page.setViewportSize({ width: 1024, height: 700 });
    await seed(page);
    const tabs = await openTabs(page, baseURL, 12);
    const overflow = await strip(page).evaluate((list) => {
      list.scrollLeft = list.scrollWidth;
      return list.scrollWidth - list.clientWidth;
    });
    expect(overflow).toBeGreaterThan(100);
    await startDrag(page, tabs[0]);
    const target = await restingPoint(page, 10, 0.2);
    await dragEventAt(page, "dragover", target.x, target.y);
    await expect(slot(page)).toHaveCount(1);
    await stripAtRest(page);
    const fit = await strip(page).evaluate((list) => {
      const items = list.querySelectorAll(":scope > [data-drop-item]");
      const mark = list.querySelector(".osio-tab-slot").getBoundingClientRect();
      return { left: mark.left - items[9].getBoundingClientRect().right, right: mark.right - items[10].getBoundingClientRect().left };
    });
    expect(Math.abs(fit.left), "the mark starts where the tab before the gap ends").toBeLessThanOrEqual(2);
    expect(Math.abs(fit.right), "the mark ends where the parted tab now starts").toBeLessThanOrEqual(2);
    await endDrag(page);
  });

  test("LL-7/8: a landed tab settles with one light, then keeps no transform, filter or clip", async ({ page, baseURL }) => {
    await seed(page);
    const [first, second] = await openTabs(page, baseURL, 3);
    await startDrag(page, first);
    const target = await restingPoint(page, 2, 0.2);
    await dragEventAt(page, "dragover", target.x, target.y);
    await dragEventAt(page, "drop", target.x, target.y);
    await endDrag(page);
    expect((await stripTabIds(page)).slice(0, 2)).toEqual([second, first]);
    const landed = strip(page).locator(`[data-tab-id="${first}"]`);
    await expect(landed).toHaveAttribute("data-settling", "");
    expect(await landed.evaluate((tab) => getComputedStyle(tab, "::after").animationName)).toBe("osio-tab-sweep");
    await expect(landed).not.toHaveAttribute("data-settling", /.*/, { timeout: 3_000 });
    const rest = await landed.evaluate((tab) => {
      const style = getComputedStyle(tab);
      return { transform: style.transform, filter: style.filter, overflow: style.overflow, after: getComputedStyle(tab, "::after").animationName };
    });
    expect(rest).toEqual({ transform: "none", filter: "none", overflow: "visible", after: "none" });
  });

  test("LL-9: the drop area's light follows the pointer with no React commit and no blur", async ({ page, baseURL }) => {
    await page.addInitScript(() => {
      globalThis.__commits = 0;
      globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
        supportsFiber: true,
        renderers: new Map(),
        inject(renderer) { this.renderers.set(1, renderer); return 1; },
        onCommitFiberRoot() { globalThis.__commits += 1; },
        onCommitFiberUnmount() {},
        onPostCommitFiberRoot() {},
        checkDCE() {},
      };
    });
    await seed(page);
    const [, second] = await openTabs(page, baseURL, 2);
    await startDrag(page, second);
    const body = await page.locator("[data-osio-pane]").first().boundingBox();
    const centre = { x: body.x + body.width * 0.5, y: body.y + body.height * 0.55 };
    await dragEventAt(page, "dragover", centre.x, centre.y);
    const zone = page.locator('[data-drop-zone="center"]');
    await expect(zone).toBeVisible();

    const idle = await page.evaluate(async () => {
      const before = globalThis.__commits;
      for (let frame = 0; frame < 60; frame += 1) await new Promise((resolve) => requestAnimationFrame(resolve));
      return globalThis.__commits - before;
    });
    const before = await page.evaluate(() => globalThis.__commits);
    for (let step = 0; step < 30; step += 1) await dragEventAt(page, "dragover", centre.x + step * 3, centre.y + step * 2);
    const moving = (await page.evaluate(() => globalThis.__commits)) - before;
    expect(moving, `commits over 30 dragovers in one zone (an idle stretch as long committed ${idle})`).toBeLessThanOrEqual(idle);

    const light = await zone.evaluate((box) => {
      const rect = box.getBoundingClientRect();
      return { x: parseFloat(box.style.getPropertyValue("--osio-drop-x")) + rect.left, y: parseFloat(box.style.getPropertyValue("--osio-drop-y")) + rect.top, blur: getComputedStyle(box).backdropFilter };
    });
    expect(Math.abs(light.x - (centre.x + 87))).toBeLessThanOrEqual(1);
    expect(Math.abs(light.y - (centre.y + 58))).toBeLessThanOrEqual(1);
    expect(light.blur).toBe("none");
    await endDrag(page);
  });

  test("LL-12: with reduced motion the mark jumps and the drop still lands and settles", async ({ page, baseURL }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await seed(page);
    const [first, second, third] = await openTabs(page, baseURL, 4);
    await startDrag(page, first);
    const near = await restingPoint(page, 2, 0.2);
    await dragEventAt(page, "dragover", near.x, near.y);
    const far = await restingPoint(page, 3, 0.2);
    await dragEventAt(page, "dragover", far.x, far.y);
    const longest = await slot(page).evaluate((mark) => Math.max(...getComputedStyle(mark).transitionDuration.split(",").map((value) => parseFloat(value))));
    expect(longest).toBeLessThanOrEqual(0.001);
    await dragEventAt(page, "drop", far.x, far.y);
    await endDrag(page);
    expect((await stripTabIds(page)).slice(0, 3)).toEqual([second, third, first]);
    await expect(strip(page).locator("[data-settling]")).toHaveCount(0, { timeout: 2_000 });
  });

  test("LL-12: with reduced transparency the drop area is solid", async ({ page, baseURL }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
    await seed(page);
    const [, second] = await openTabs(page, baseURL, 2);
    await startDrag(page, second);
    const body = await page.locator("[data-osio-pane]").first().boundingBox();
    await dragEventAt(page, "dragover", body.x + body.width * 0.5, body.y + body.height * 0.55);
    const zone = page.locator("[data-drop-zone]");
    await expect(zone).toBeVisible();
    expect(await zone.evaluate((box) => getComputedStyle(box).backgroundImage)).toBe("none");
    await endDrag(page);
  });
});
