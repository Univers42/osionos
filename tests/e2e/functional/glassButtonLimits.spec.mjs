// The limits the glass Button keeps (ruling "glass kit 2", 2026-12-14): at most 24 layers on a
// page, mounted near the viewport only and taken away when they leave it, with nothing left
// behind (G2-10); one engine for the life of the page, so a lost context never adds a second set
// of window listeners (G2-4); and in the desktop files edition, a glass Button that covers
// nothing its CSS body did not, so a files frame flush against it keeps taking edits (G2-18).
//
// Caveat: listeners are counted on window, document and <html> only, by wrapping
// addEventListener before the app loads; a listener added through an `on…` property is not seen.
// What the engine itself installed is told apart by the call stack naming a vendored kit module,
// which holds on the dev server these specs run against and would not in a bundled build.
// The files frames are stand-ins (support/filesFrames.mjs) in Chromium on the web build.

import { expect, test } from "@playwright/test";

import { placeFrames, reports } from "../support/filesFrames.mjs";
import { askForGlass, boardHosts, mountBoard, openGlassBoard, openLiquidGlass, readyHosts } from "../support/glassButton.mjs";

/** Counts, from page start: listeners on window, document and <html>, observers on <html>, the observers the glass body shares, WebGL2 contexts, and what the engine installed of the first two. */
const COUNT_GLOBALS = () => {
  const counts = { listeners: {}, htmlObservers: 0, nearObservers: 0, contexts: [], engine: { listeners: {}, htmlObservers: 0 } };
  globalThis.__counts = counts;
  const byEngine = () => new Error("who").stack.includes("/glass/vendor/kit/");
  const watched = new Set([globalThis, document]);
  const isWatched = (target) => watched.has(target) || target === document.documentElement;
  const add = EventTarget.prototype.addEventListener;
  const remove = EventTarget.prototype.removeEventListener;
  const seen = new Map();
  const keyOf = (type, how) => `${type}/${typeof how === "boolean" ? how : Boolean(how?.capture)}`;
  EventTarget.prototype.addEventListener = function addCounted(type, listener, how) {
    if (isWatched(this) && listener) {
      const mine = seen.get(listener) ?? new Set();
      const key = `${this === globalThis ? "window" : this === document ? "document" : "html"}/${keyOf(type, how)}`;
      if (!mine.has(key)) {
        mine.add(key);
        seen.set(listener, mine);
        counts.listeners[type] = (counts.listeners[type] ?? 0) + 1;
        if (byEngine()) counts.engine.listeners[type] = (counts.engine.listeners[type] ?? 0) + 1;
        how?.signal?.addEventListener("abort", () => { if (mine.delete(key)) counts.listeners[type] -= 1; });
      }
    }
    return add.call(this, type, listener, how);
  };
  EventTarget.prototype.removeEventListener = function removeCounted(type, listener, how) {
    if (isWatched(this) && listener) {
      const key = `${this === globalThis ? "window" : this === document ? "document" : "html"}/${keyOf(type, how)}`;
      if (seen.get(listener)?.delete(key)) counts.listeners[type] -= 1;
    }
    return remove.call(this, type, listener, how);
  };
  const observe = MutationObserver.prototype.observe;
  const disconnect = MutationObserver.prototype.disconnect;
  const onHtml = new Set();
  MutationObserver.prototype.observe = function observeCounted(target, options) {
    if (target === document.documentElement && !onHtml.has(this)) {
      onHtml.add(this);
      counts.htmlObservers += 1;
      if (byEngine()) counts.engine.htmlObservers += 1;
    }
    return observe.call(this, target, options);
  };
  MutationObserver.prototype.disconnect = function disconnectCounted() {
    if (onHtml.delete(this)) counts.htmlObservers -= 1;
    return disconnect.call(this);
  };
  const Near = globalThis.IntersectionObserver;
  globalThis.IntersectionObserver = class extends Near {
    constructor(callback, options) {
      super(callback, options);
      if (options?.rootMargin === "200px") counts.nearObservers += 1;
    }
  };
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function getCounted(kind, ...rest) {
    const context = getContext.call(this, kind, ...rest);
    if (kind === "webgl2" && context && !counts.contexts.includes(context)) counts.contexts.push(context);
    return context;
  };
};
const counts = (page) => page.evaluate(() => ({ listeners: { ...globalThis.__counts.listeners }, htmlObservers: globalThis.__counts.htmlObservers, nearObservers: globalThis.__counts.nearObservers, contexts: globalThis.__counts.contexts.length }));
/** What the engine installed and never takes away: its listeners by type, and its observers on <html>. */
const installed = (page) => page.evaluate(() => ({ listeners: { ...globalThis.__counts.engine.listeners }, htmlObservers: globalThis.__counts.engine.htmlObservers }));
const canvases = (page) => page.locator("[data-glass-board] [data-glass-host] > canvas");
/** Glass the app already draws outside the board (the header's own Buttons): it shares the 24. */
const outsideBoard = (page) => page.locator("[data-glass-host][data-glass-ready]:not([data-glass-board] *)");
/** Refracting is a new profile's default (8a482c08e): a profile that stored Painted asks for no glass. */
async function choosePainted(page, baseURL) {
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await page.evaluate(async () => {
    const { DEFAULT_APPEARANCE } = await import("/src/shared/config/appearance.ts");
    localStorage.setItem("osionos:appearance", JSON.stringify({ ...DEFAULT_APPEARANCE, glassControls: "plain" }));
  });
}
const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

test("at most 24 Buttons are glass, one observer watches them all, and 100 scrolls out and back leave nothing behind (G2-10)", async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  await page.addInitScript(COUNT_GLOBALS);
  await openLiquidGlass(page, baseURL);
  await askForGlass(page);
  await page.waitForTimeout(800);
  const room = 24 - (await outsideBoard(page).count());
  await mountBoard(page, { count: 30, style: "left:300px;top:120px;width:760px;height:420px;padding:16px;overflow:auto", spacer: 3000 });
  await expect(boardHosts(page)).toHaveCount(30);
  await expect(canvases(page)).toHaveCount(room);
  await expect(readyHosts(page)).toHaveCount(room);
  const refused = page.locator("[data-glass-board] [data-glass-host]:not([data-glass-ready])");
  await expect(refused).toHaveCount(30 - room);
  expect(await refused.first().evaluate((el) => getComputedStyle(el).backgroundImage), "a refused Button keeps the material's CSS body").toContain("linear-gradient");
  const before = await counts(page);
  expect(before.nearObservers, "one IntersectionObserver for every host").toBe(1);
  expect(before.contexts, "the engine's context").toBeLessThanOrEqual(2);

  await page.evaluate(async (frameSource) => {
    const frame = new Function(`return (${frameSource})()`);
    const board = document.querySelector("[data-glass-board]");
    for (let cycle = 0; cycle < 100; cycle += 1) {
      board.scrollTop = 2400;
      await frame();
      board.scrollTop = 0;
      await frame();
    }
  }, frame.toString());
  await page.evaluate(() => { document.querySelector("[data-glass-board]").scrollTop = 2400; });
  await expect(canvases(page), "out of sight: every layer is taken away").toHaveCount(0);
  await page.evaluate(() => { document.querySelector("[data-glass-board]").scrollTop = 0; });
  await expect(readyHosts(page)).toHaveCount(room);
  expect(await counts(page)).toEqual(before);
});

test("after three lost contexts there is still one engine's worth of window listeners, and the Buttons are CSS ones (G2-4)", async ({ page, baseURL }) => {
  await page.addInitScript(COUNT_GLOBALS);
  await choosePainted(page, baseURL);
  await openLiquidGlass(page, baseURL);
  expect(await installed(page), "no glass asked for: no engine").toEqual({ listeners: {}, htmlObservers: 0 });
  const bare = await counts(page);
  await askForGlass(page);
  const board = { count: 6, style: "left:500px;top:200px;width:520px;padding:24px" };
  await mountBoard(page, board);
  await expect(readyHosts(page)).toHaveCount(board.count);
  const one = await installed(page);
  // Three of the engine's own: where the pointer is, a pull that follows it, the light of a press.
  expect(one.listeners.pointermove, "the engine's pointermove listeners").toBe(3);
  expect(one.htmlObservers, "and it watches <html> once").toBe(1);
  const { contexts } = await counts(page);
  expect(contexts - bare.contexts, "with one WebGL2 context").toBe(1);

  for (let loss = 1; loss <= 3; loss += 1) {
    await page.evaluate(() => { for (const context of globalThis.__counts.contexts) if (!context.isContextLost()) context.getExtension("WEBGL_lose_context")?.loseContext(); });
    await expect(readyHosts(page), `loss ${loss}: the CSS Buttons are back`).toHaveCount(0);
    await mountBoard(page, board);
    await expect(boardHosts(page)).toHaveCount(board.count);
    await page.waitForTimeout(600);
    await expect(readyHosts(page), `loss ${loss}: no second engine`).toHaveCount(0);
    expect(await installed(page), `loss ${loss}: nothing installed twice`).toEqual(one);
    expect((await counts(page)).contexts, `loss ${loss}: no new context`).toBe(contexts);
  }
});

test("in the files edition, glass Buttons flush against each kind of files frame leave it unobscured while hovered, held and released (G2-18)", async ({ page, baseURL }) => {
  await openLiquidGlass(page, baseURL);
  const unobscured = await placeFrames(page);
  await expect.poll(() => reports(page), { timeout: 10_000 }).toMatchObject(unobscured);
  expect(Object.keys(unobscured).length, "a pane frame and the sidebar card's").toBeGreaterThanOrEqual(2);

  await askForGlass(page);
  for (const name of Object.keys(unobscured)) {
    const slot = await page.locator(`[data-lg-slot="${name}"] iframe`).boundingBox();
    // The check can fail: with the files edition's cut undone, the canvas reaches 10 px over the frame.
    const uncut = await page.addStyleTag({ content: "[data-glass-host] { overflow: visible !important; }" });
    // Two rows of Buttons; the lower row's bottom edge is the frame's top edge.
    await mountBoard(page, { count: 6, style: `left:${Math.round(slot.x)}px;top:${Math.floor(slot.y) - 68}px;width:${Math.min(Math.round(slot.width), 360)}px;height:68px;padding:0;align-content:flex-end;background:transparent`, gap: 4 });
    await expect(readyHosts(page)).toHaveCount(6);
    const nearest = (await boardHosts(page).all()).at(-1);
    const box = await nearest.boundingBox();
    const apart = slot.y - (box.y + box.height);
    expect(apart >= 0 && apart < 1, `${name}: the nearest Button ends ${apart} px above the frame`).toBe(true);
    await expect.poll(async () => (await reports(page))[name].visible, { message: `${name}: an uncut canvas covers the frame` }).toBe(false);
    await uncut.evaluate((style) => style.remove());
    await expect.poll(() => reports(page), { message: `${name}: cut at the Button's edge, the frame is clear` }).toMatchObject(unobscured);

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(500);
    expect(await reports(page), `${name}: hovered`).toMatchObject(unobscured);
    await page.mouse.down();
    await page.waitForTimeout(500);
    expect(await reports(page), `${name}: held`).toMatchObject(unobscured);
    await page.mouse.up();
    await page.waitForTimeout(500);
    expect(await reports(page), `${name}: released`).toMatchObject(unobscured);
    await page.mouse.move(4, 896);
  }
});
