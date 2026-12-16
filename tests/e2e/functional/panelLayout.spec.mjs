// Every floating panel stays inside the viewport and the chrome, attached to its trigger,
// uncovered and legible, at 1440, 1024 and 390 wide (tests/e2e/support/layoutProbe.mjs).
// The negative control seeds a broken panel first: a probe that cannot see it proves nothing.
// Caveat: the beta banner is injected here with the style edge.conf ships (groot
// infrastructure/beta/edge.conf), copied by hand, so a change there is not seen here.

import { expect, test } from "@playwright/test";

import { createNewWorkspacePage, openPageMenuPanel } from "../../browser/core/app.mjs";
import { expectLayoutClean, probeLayout } from "../support/layoutProbe.mjs";
import { openLauncher } from "../support/launcher.mjs";
import { activityRail, openRailItem, railMoreMenu } from "../support/rail.mjs";

const DESKTOP = [{ width: 1440, height: 900 }, { width: 1024, height: 768 }];
const PHONE = { width: 390, height: 844 };
const BETA_BANNER =
  "position:fixed;z-index:2147483647;left:50%;bottom:calc(var(--osio-float-inset-bottom,0px) + 6px);transform:translateX(-50%);padding:3px 10px;border-radius:6px;background:#b45309;color:#fff;font:600 12px system-ui,sans-serif;pointer-events:none;opacity:.9";

async function boot(page, baseURL, viewport) {
  await page.setViewportSize(viewport);
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await createNewWorkspacePage(page);
}

async function seedBrokenPanel(page) {
  await page.evaluate(() => {
    const panel = document.createElement("div");
    panel.id = "seeded-overflow";
    panel.style.cssText = "position:fixed;left:24px;bottom:-40px;width:160px;height:200px;background:#fff";
    panel.innerHTML = '<span style="display:block;width:60px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">A label far too long to fit</span>';
    document.body.append(panel);
  });
  return page.locator("#seeded-overflow");
}

for (const viewport of [...DESKTOP, PHONE]) {
  test(`negative control: a seeded overflow fails the probe at ${viewport.width}`, async ({ page, baseURL }) => {
    await boot(page, baseURL, viewport);
    const findings = await probeLayout(page, await seedBrokenPanel(page));
    expect(findings).toContain("overflow-bottom 40px");
    expect(findings.some((finding) => finding.startsWith("covers chrome-bottom"))).toBe(viewport.width < 768);
    expect(findings).toContain('truncated without title "A label far too long to "');
  });
}

for (const viewport of DESKTOP) {
  test.describe(`desktop panels at ${viewport.width}`, () => {
    test.beforeEach(async ({ page, baseURL }) => boot(page, baseURL, viewport));

    test("the rail More menu sits on its trigger, below the menubar, with no tooltip over it", async ({ page }) => {
      const trigger = activityRail(page).getByRole("tab", { name: /^More/ });
      await trigger.hover();
      await trigger.click();
      await expectLayoutClean(page, "rail More", railMoreMenu(page), { trigger });
    });

    test("the workspace menu stays inside the viewport on its trigger", async ({ page }) => {
      const trigger = page.getByRole("button", { name: "More workspace options" });
      await trigger.click();
      await expectLayoutClean(page, "workspace menu", page.getByTestId("workspace-menu"), { trigger });
    });

    test("the page menu and Share", async ({ page }) => {
      await openPageMenuPanel(page, "more");
      const trigger = page.getByRole("button", { name: "Open page configuration" }).first();
      await expectLayoutClean(page, "page menu", page.getByTestId("page-config-menu"), { trigger });
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      const share = page.getByRole("button", { name: "Share page" });
      await share.click();
      await expectLayoutClean(page, "Share", page.getByRole("dialog", { name: "Share" }), { trigger: share });
    });

    test("the messenger dock and notifications", async ({ page }) => {
      await page.getByRole("button", { name: /^(Open messaging|Messaging, \d+ unread)$/ }).click();
      await expectLayoutClean(page, "messenger dock", page.getByRole("region", { name: "Messaging" }), { floating: false });
      await page.getByRole("button", { name: "Collapse messaging" }).click();
      await openRailItem(page, "Notifications");
      await expectLayoutClean(page, "notifications", page.getByRole("region", { name: "Notifications" }).first(), { floating: false });
    });

    test("an open property list follows its trigger when the page moves under it", async ({ page }) => {
      await page.evaluate(async () => {
        const { usePageStore } = await import("/src/store/usePageStore.ts");
        const store = usePageStore.getState();
        store.patchPage(store.activePage?.id, { properties: [{ key: "stage", label: "Stage", type: "select", value: "", options: ["Todo", "Done"] }] });
      });
      const group = page.getByRole("group", { name: "Page properties" });
      const trigger = group.getByRole("combobox", { name: "Stage" });
      await trigger.click();
      await expect(page.getByRole("listbox")).toBeVisible();
      // What the phone page's slide-in does to an open list: a transform, no scroll or resize.
      await group.evaluate((el) => { el.style.transform = "translateY(120px)"; });
      await expectLayoutClean(page, "property list", page.getByRole("listbox"), { trigger });
    });

    test("a crowded tab strip keeps its active tab in view and shows there is more", async ({ page }) => {
      for (let i = 0; i < 10; i += 1) await createNewWorkspacePage(page);
      const strip = page.locator("[data-osio-tabstrip]").first();
      await expectLayoutClean(page, "tab strip", strip, { floating: false });
      await expect(strip.locator("[data-active]")).toBeInViewport({ ratio: 1 });
    });

    test("launcher section headers and rows share one text column", async ({ page }) => {
      await openLauncher(page);
      await page.keyboard.type(">");
      const listbox = page.getByRole("listbox", { name: "Results" });
      // The glass brings the rows in on their own (K4-1b): read the column once they have landed.
      const columns = () => listbox.evaluate((list) => {
        const left = list.getBoundingClientRect().left;
        const header = list.querySelector('li[role="presentation"]');
        const icon = list.querySelector('li[role="option"] > span');
        const inset = (el) => Math.round(el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft) - left);
        return [inset(header), Math.round(icon.getBoundingClientRect().left - left)];
      });
      await expect.poll(async () => { const [head, row] = await columns(); return head - row; }).toBe(0);
    });

    // ADR 0013: with the library's glass (the default, Refracting) the field itself expands into the
    // launcher: the panel starts at the field's top, its input stays on the field, never centred.
    test("the launcher expands out of the top-bar field, its input on the field, in the viewport", async ({ page }) => {
      const field = await page.getByTestId("launcher-trigger").boundingBox();
      await openLauncher(page);
      await page.keyboard.type("p");
      await expect(page.getByRole("listbox", { name: "Results" })).toBeVisible();
      const box = await page.locator(".osio-launcher-panel").evaluate((el) => {
        el.getAnimations().forEach((a) => a.finish());
        const r = el.getBoundingClientRect();
        const row = el.querySelector("[data-launcher-input]").getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, row: { x: row.x, y: row.y, width: row.width, height: row.height } };
      });
      for (const key of ["x", "y", "width", "height"]) expect(Math.abs(box.row[key] - field[key]), `the input row's ${key} is the field's`).toBeLessThanOrEqual(1);
      expect(Math.abs(box.top - field.y), "the panel's top is the field's").toBeLessThanOrEqual(1);
      expect(box.bottom).toBeGreaterThan(field.y + field.height);
      expect(box.left).toBeLessThanOrEqual(field.x + 1);
      expect(box.right).toBeGreaterThanOrEqual(field.x + field.width - 1);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(viewport.width);
      expect(box.bottom).toBeLessThanOrEqual(viewport.height);
    });
  });
}

test.describe("phone panels at 390", () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test.beforeEach(async ({ page, baseURL }) => {
    await page.goto(baseURL, { waitUntil: "domcontentloaded" });
    await page.getByRole("navigation", { name: "Primary" }).waitFor();
    await page.evaluate((style) => {
      const banner = document.createElement("div");
      banner.style.cssText = style;
      banner.textContent = "BETA · develop build · writes real data";
      document.body.prepend(banner);
    }, BETA_BANNER);
  });

  test("the tab bar and New page are not covered by the banner or the messenger stack", async ({ page }) => {
    const tabs = page.getByRole("navigation", { name: "Primary" });
    for (const name of ["Home", "Search", "Inbox", "Agent"]) {
      await expectLayoutClean(page, `${name} tab`, tabs.getByRole("button", { name }), { floating: false });
    }
    await expectLayoutClean(page, "New page", page.getByRole("button", { name: "New page" }), { floating: false });
  });

  test("the messenger stack opens legible, one surface at a time", async ({ page }) => {
    await page.getByRole("button", { name: /^(Open messaging|Messaging, \d+ unread)$/ }).click();
    await expectLayoutClean(page, "messenger stack", page.getByRole("region", { name: "Messaging" }), { floating: false });
  });

  test("the Invite members card's dismiss button is clear of the messenger bubble", async ({ page }) => {
    const dismiss = page.getByRole("button", { name: "Dismiss invitation" });
    await dismiss.scrollIntoViewIfNeeded();
    await expectLayoutClean(page, "Dismiss invitation", dismiss, { floating: false });
    await expectLayoutClean(page, "messenger bubble", page.getByRole("button", { name: /^(Open messaging|Messaging, \d+ unread)$/ }), { floating: false });
  });

  test("the beta banner clears every control of the open Account sheet", async ({ page }) => {
    await page.getByRole("button", { name: "Account and settings" }).click();
    const sheet = page.getByRole("dialog", { name: "Account and settings" });
    await expect(sheet.getByRole("button", { name: "Sign out" })).toBeVisible();
    await sheet.evaluate(async (el) => {
      await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
      el.scrollTop = el.scrollHeight;
    });
    const banner = page.getByText("BETA · develop build");
    const [bannerBox, controls] = await Promise.all([
      banner.boundingBox(),
      sheet.getByRole("button").evaluateAll((buttons) => buttons.map((b) => ({ name: b.textContent.trim(), ...b.getBoundingClientRect().toJSON() }))),
    ]);
    const hidden = controls.filter((c) => c.left < bannerBox.x + bannerBox.width && c.right > bannerBox.x && c.top < bannerBox.y + bannerBox.height && c.bottom > bannerBox.y);
    expect(hidden.map((c) => c.name)).toEqual([]);
  });

  // Flaky at 390 px in CI run 47641056384 (`Error: Settings`), not reproducible 5x on 86b999e79; suspect the Preferences split (13e6ca42a) racing the sheet's Settings row.
  test("Settings and Share stay inside the screen", async ({ page }) => {
    await page.getByRole("button", { name: "Account and settings" }).click();
    const sheet = page.getByRole("dialog", { name: "Account and settings" });
    await expectLayoutClean(page, "account sheet", sheet, { floating: false });
    await sheet.getByRole("button", { name: "Settings" }).click();
    await expectLayoutClean(page, "Settings", page.getByTestId("phone-page").last(), { floating: false });
  });
});
