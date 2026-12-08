// #295 (subject III.3, responsive): at a phone's 390x844 and a tablet's 768x1024, no main surface
// is cut off by the window's right edge and the document never scrolls sideways. Production at
// 390 px had the messaging panel past the edge ("Mes") and the rail beside a clipped Calendar.

import { expect, test } from "@playwright/test";
import { activityRail, railItem } from "../support/rail.mjs";

import { stubBridge } from "../support/bridgeStub.mjs";
import { clippedPastRight, pageScrollsSideways } from "../support/viewportOverflow.mjs";
import { isPhoneWidth, openMoreOnPhone, openSettingsOnPhone, phoneBack } from "../support/phoneNav.mjs";

const DM = {
  id: "dm-bob", workspaceId: "ws-1", kind: "dm", name: "Bob Jones", topic: null,
  createdBy: "user-456", isPrivate: true, memberRole: "member", createdAt: "2026-10-30T09:00:00.000Z",
};
const MESSAGE = {
  id: "m-bob-1", channelId: DM.id, authorId: "user-456", authorName: "Bob Jones",
  content: "Are we still on for the review at three?", createdAt: "2026-10-30T09:05:00.000Z", reactions: [],
};

async function stubChat(page) {
  await stubBridge(page, (url, request) => {
    // The create answers, so "New page" opens a new page: on a 503 the tablet test read the Home
    // page's own title, and the phone (whose Home has none) found no title at all.
    if (url.pathname === "/api/pages" && request.method() === "POST") {
      return { json: { ...request.postDataJSON(), _id: NEW_PAGE_ID, updatedAt: new Date().toISOString(), archivedAt: null } };
    }
    if (request.method() !== "GET") return undefined;
    if (url.pathname === "/api/chat/channels") return { json: { channels: [DM] } };
    if (url.pathname === `/api/chat/channels/${DM.id}/messages`) {
      return { json: { channelId: DM.id, workspaceId: DM.workspaceId, messages: [MESSAGE] } };
    }
    return undefined;
  });
  await page.route("https://calendar.invalid/**", (route) => route.fulfill({
    contentType: "text/html",
    body: "<!doctype html><title>Calendar</title><header style='display:flex;justify-content:space-between'><b>November 2026</b><button>Today</button></header>",
  }));
}

/** The rail's panels and tabs other than Conversations and Calendar, which have their own tests. */
const NEW_PAGE_ID = "33333333-3333-4333-8333-333333333333";
const RAIL_SURFACES = ["Explorer", "Search", "Databases", "My Tasks", "Shared", "Library", "Source Control", "Run",
  "Problems", "Issues", "Assistant", "Notifications", "Marketplace", "Settings"];

/** The phone shell's counterparts of RAIL_SURFACES: below 768px the rail is gone (b72f773d7), its
 *  Search, Notifications and Assistant panels are the Search, Inbox and Agent tabs, and
 *  Library, Settings and the Marketplace sit in the account sheet. The other panels have no phone entry point by design. */
const PHONE_TABS = ["Search", "Inbox", "Agent"];
const phoneTab = (page, name) => page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name, exact: true });

/** openSignedIn, minus its wait on the first "Settings" button, which a phone lays out hidden. */
async function openSignedIn(page, baseURL) {
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  // The rail's Home tab on a tablet; the phone shell's bottom tab bar below 768px.
  await page.locator('[role="tab"][aria-label="Home"]').or(page.getByRole("navigation", { name: "Primary" })).first().waitFor();
  await page.evaluate(() => globalThis.__playgroundUserStore.setState({ activePageJwt: () => "e2e-page-jwt" }));
}

/** The rail item, wherever the layout puts it at this width: the rail (or its More menu)
 *  when the activity rail is drawn, else the phone drawer or bottom bar. */
async function surfaceItem(page, name) {
  if (await activityRail(page).isVisible()) return railItem(page, name);
  return page.getByRole("button", { name, exact: true }).or(page.getByRole("tab", { name, exact: true })).first();
}

/** A screenshot kept on disk for the PR, pass or fail (the done-when of #295 asks for them). */
async function attachScreenshot(page, testInfo, name) {
  const path = testInfo.outputPath(`${name}.png`);
  await page.screenshot({ path });
  await testInfo.attach(name, { path, contentType: "image/png" });
}

async function expectFits(page, surface) {
  await page.waitForTimeout(300);
  expect(await pageScrollsSideways(page), `${surface}: the document scrolls sideways`).toBe(false);
  expect(await clippedPastRight(page), `${surface}: cut off by the right edge`).toEqual([]);
}

async function expectInside(page, locator, surface) {
  const box = await locator.boundingBox();
  const width = page.viewportSize().width;
  expect(box, `${surface}: the control is laid out`).not.toBeNull();
  expect(box.x, `${surface}: starts inside the window`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${surface}: ends inside the window`).toBeLessThanOrEqual(width + 0.5);
}

for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }]) {
  test.describe(`mobile layout at ${viewport.width}x${viewport.height} (#295)`, () => {
    test.use({ viewport, hasTouch: true, isMobile: viewport.width < 768 });

    test("Home and a new page fit the window", async ({ page, baseURL }, testInfo) => {
      await stubChat(page);
      await openSignedIn(page, baseURL);
      await expectFits(page, "Home");
      await attachScreenshot(page, testInfo, `home-${viewport.width}`);
      await page.getByRole("button", { name: "New page", exact: true }).first().click();
      // On a phone the new page is pushed over Home; on a tablet it replaces Home in the pane.
      const opened = isPhoneWidth(page) ? page.getByTestId("phone-page").last() : page;
      const title = opened.getByRole("textbox", { name: "Page title" });
      await expect(opened.getByRole("heading", { level: 1, name: "Untitled", exact: true })).toBeVisible();
      await expect(title).toBeVisible();
      await expectFits(page, "New page");
      await expectInside(page, title, "Page title");
      await attachScreenshot(page, testInfo, `page-${viewport.width}`);
    });

    test("every other rail surface fits the window", async ({ page, baseURL }, testInfo) => {
      await stubChat(page);
      await openSignedIn(page, baseURL);
      if (isPhoneWidth(page)) {
        for (const name of PHONE_TABS) {
          await phoneTab(page, name).click();
          await expectFits(page, name);
          await attachScreenshot(page, testInfo, `${name.toLowerCase()}-${viewport.width}`);
        }
        await phoneTab(page, "Home").click();
        await openMoreOnPhone(page, "Library");
        await expectFits(page, "Library");
        await attachScreenshot(page, testInfo, `library-${viewport.width}`);
        await phoneBack(page);
        await openSettingsOnPhone(page);
        await expectFits(page, "Settings");
        await attachScreenshot(page, testInfo, `settings-${viewport.width}`);
        return;
      }
      for (const name of RAIL_SURFACES) {
        await (await surfaceItem(page, name)).click();
        await expectFits(page, name);
        await attachScreenshot(page, testInfo, `${name.toLowerCase().replaceAll(" ", "-")}-${viewport.width}`);
      }
    });

    test("the messaging panel and a conversation fit the window", async ({ page, baseURL }, testInfo) => {
      await stubChat(page);
      await openSignedIn(page, baseURL);
      // A phone has no Conversations panel (the rail is gone): the messaging dock lists the DMs.
      const phone = isPhoneWidth(page);
      if (phone) await page.getByRole("button", { name: "Open messaging" }).click();
      else await (await surfaceItem(page, "Conversations")).click();
      const panel = phone ? page.getByRole("region", { name: "Messaging" }) : page.locator('[data-sidebar-panel="conversations"]');
      await expect(panel).toBeVisible();
      await expectFits(page, "Conversations panel");
      await expectInside(page, panel, "Conversations panel");
      await panel.getByText(DM.name).first().click();
      await expect(page.getByText(MESSAGE.content)).toBeVisible();
      await expectFits(page, "Conversation");
      await expectInside(page, page.getByPlaceholder(`Message #${DM.name}`), "Composer");
      await attachScreenshot(page, testInfo, `messaging-${viewport.width}`);
    });

    test("the Calendar takes the window's width", async ({ page, baseURL }, testInfo) => {
      await stubChat(page);
      await openSignedIn(page, baseURL);
      if (isPhoneWidth(page)) await openMoreOnPhone(page, "Calendar");
      else await (await surfaceItem(page, "Calendar")).click();
      const frame = page.locator('iframe[src^="https://calendar.invalid"]');
      await expect(frame).toBeVisible();
      await expectFits(page, "Calendar");
      await expectInside(page, frame, "Calendar frame");
      await expectInside(page, page.frameLocator('iframe[src^="https://calendar.invalid"]').getByRole("button", { name: "Today" }), "Calendar header");
      await attachScreenshot(page, testInfo, `calendar-${viewport.width}`);
    });
  });
}

test("the probe reports an element past the right edge, so a pass is not vacuous", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubChat(page);
  await openSignedIn(page, baseURL);
  await page.evaluate(() => {
    const wide = document.createElement("div");
    wide.className = "probe-wide";
    wide.style.cssText = "position:fixed;top:0;left:0;width:469px;height:8px";
    document.body.append(wide);
  });
  expect(await clippedPastRight(page)).toContain("DIV.probe-wide right=469");
});
