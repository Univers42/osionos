// The 3D bot stage on the empty workspace (H7, HC55): one WebGL context, the 2D portraits when
// WebGL is missing or motion is reduced, and a loop that stops while the tab is hidden or the
// stage is scrolled away.

import { expect, test } from "@playwright/test";

import { closeAllTabs, openFreshPage } from "../../browser/core/app.mjs";

const stage = (page) => page.getByTestId("bot-stage-3d");
const fallbackTeam = (page) => page.getByTestId("empty-workspace").locator(".osio-bot-team--compact");

// Records every WebGL context the page obtains. The dev server runs under StrictMode, which
// mounts the stage, unmounts it and mounts it again in one task: that first mount must not build
// a context at all, since force-losing it blocked the renderer for up to 14 s on software GL.
// The liquid-glass renderers keep a context of their own for the header's glass (one per page,
// glass kit 2 and 4): those are left out by the module that asks for them.
// Caveat: read from the call stack, so a glass context made from a file outside glass/ counts.
function recordWebGLContexts() {
  const contexts = new Set();
  globalThis.__createdWebGLContexts = () => contexts.size;
  globalThis.__liveWebGLContexts = () => [...contexts].filter((context) => !context.isContextLost()).length;
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function getContext(kind, ...rest) {
    const context = original.call(this, kind, ...rest);
    const glass = /\/osionos-ui\/src\/glass\//.test(new Error().stack ?? "");
    if (context && !glass && /^(webgl|webgl2|experimental-webgl)$/.test(kind)) contexts.add(context);
    return context;
  };
}

const liveContexts = (page) => page.evaluate(() => globalThis.__liveWebGLContexts());

async function openEmptyWorkspace(page, baseURL) {
  await openFreshPage(page, baseURL);
  await closeAllTabs(page);
  await expect(page.getByTestId("empty-workspace")).toBeVisible();
}

test.describe("bot stage", () => {
  test("renders the robot in one WebGL context, runs only while seen, and releases it on unmount", async ({ page, baseURL }) => {
    await page.addInitScript(recordWebGLContexts);
    await openEmptyWorkspace(page, baseURL);

    const canvas = stage(page).locator("canvas");
    await expect(canvas).toHaveAttribute("data-running", "true", { timeout: 20_000 });
    await expect(fallbackTeam(page)).toHaveCount(0);
    expect(await liveContexts(page)).toBe(1);
    expect(await page.evaluate(() => globalThis.__createdWebGLContexts())).toBe(1);

    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(canvas).toHaveAttribute("data-running", "false");
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(canvas).toHaveAttribute("data-running", "true");

    await stage(page).evaluate((element) => {
      element.style.position = "fixed";
      element.style.top = "-4000px";
    });
    await expect(canvas).toHaveAttribute("data-running", "false");
    await stage(page).evaluate((element) => {
      element.style.position = "";
      element.style.top = "";
    });
    await expect(canvas).toHaveAttribute("data-running", "true");
    expect(await liveContexts(page)).toBe(1);

    await page.getByTestId("empty-workspace").getByRole("button", { name: /New page/ }).click();
    await expect(stage(page)).toHaveCount(0);
    await expect.poll(() => liveContexts(page)).toBe(0);
  });

  test("shows the 2D portraits when motion is reduced", async ({ page, baseURL }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openEmptyWorkspace(page, baseURL);
    await expect(fallbackTeam(page)).toBeVisible();
    await expect(stage(page)).toHaveCount(0);
  });

  test("shows the 2D portraits when the browser has no WebGL", async ({ page, baseURL }) => {
    await page.addInitScript(() => {
      delete globalThis.WebGLRenderingContext;
      delete globalThis.WebGL2RenderingContext;
    });
    await openEmptyWorkspace(page, baseURL);
    await expect(fallbackTeam(page)).toBeVisible();
    await expect(stage(page)).toHaveCount(0);
  });
});
