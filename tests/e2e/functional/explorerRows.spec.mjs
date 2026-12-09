// ************************************************************************** //
//                                                                            //
//                                                        :::      ::::::::   //
//   explorerRows.spec.mjs                              :+:      :+:    :+:   //
//                                                    +:+ +:+         +:+     //
//   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        //
//                                                +#+#+#+#+#+   +#+           //
//   Created: 2026/10/14 00:00:00 by dlesieur          #+#    #+#             //
//   Updated: 2026/10/14 00:00:00 by dlesieur         ###   ########.fr       //
//                                                                            //
// ************************************************************************** //

// The sidebar Explorer wears the Calm canvas row language: a file-tree row, a
// Recents page row and a section label are one family, and the IDE states
// (toolbar, empty, offline terminal) use the kit controls.

import { expect, test } from "@playwright/test";

import { explorerRow } from "../../browser/core/app.mjs";
import { tokenValue } from "../support/styleguideHelpers.mjs";

const ROW_LOOK = ["height", "borderTopLeftRadius", "paddingLeft", "fontSize", "fontWeight", "color"];
const FILES = '[data-sidebar-panel="files"]';

const read = (locator, properties) =>
  locator.evaluate((el, names) => Object.fromEntries(names.map((name) => [name, getComputedStyle(el).getPropertyValue(name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`))])), properties);

// The tree row is the li's inner div; the Recents row is the kit SidebarNavItem's outer div.
const treeRow = (page, title) => explorerRow(page, title).locator("> div");
const pageRow = (page, title) => page.locator(FILES).getByRole("button", { name: new RegExp(title) }).first().locator("xpath=..");

async function bootExplorer(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem("osio:perf", "1"));
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("treeitem").first().waitFor({ timeout: 60_000 });
  // A row's colour fade outlives the mouse leaving it; the specs compare settled values.
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important}" });
}

async function visitTwoPages(page) {
  await explorerRow(page, "Getting Started").click();
  await explorerRow(page, "Project Roadmap").click();
  await page.mouse.move(700, 500);
}

test("a file row and a page row share height, radius, indent, type and colour", async ({ page }) => {
  test.setTimeout(120_000);
  await bootExplorer(page);
  await visitTwoPages(page);
  // Getting Started is idle in both lists; Project Roadmap is the open page in both. A tree
  // page sits one step inside its Private section, whose row starts at the page row's gutter.
  const look = ROW_LOOK.filter((name) => name !== "paddingLeft");
  expect(await read(treeRow(page, "Getting Started"), look)).toEqual(await read(pageRow(page, "Getting Started"), look));
  const [section, tree, kit] = [await read(treeRow(page, "Private"), ["paddingLeft"]), await read(treeRow(page, "Getting Started"), ["paddingLeft"]), await read(pageRow(page, "Getting Started"), ["paddingLeft"])];
  expect(section.paddingLeft).toBe(kit.paddingLeft);
  expect(parseFloat(tree.paddingLeft) - parseFloat(section.paddingLeft)).toBe(12);
  const open = ["backgroundColor", "color"];
  expect(await read(treeRow(page, "Project Roadmap"), open)).toEqual(await read(pageRow(page, "Project Roadmap"), open));
  expect((await read(treeRow(page, "Project Roadmap"), ["backgroundColor"])).backgroundColor).toBe(await tokenValue(page, "background-color", "--osio-bg-muted"));
});

test("a file row and a page row paint the same hover fill", async ({ page }) => {
  test.setTimeout(120_000);
  await bootExplorer(page);
  await visitTwoPages(page);
  await treeRow(page, "Getting Started").hover();
  const fill = await tokenValue(page, "background-color", "--osio-bg-hover");
  await expect.poll(async () => (await read(treeRow(page, "Getting Started"), ["backgroundColor"])).backgroundColor).toBe(fill);
  await pageRow(page, "Getting Started").hover();
  await expect.poll(async () => (await read(pageRow(page, "Getting Started"), ["backgroundColor"])).backgroundColor).toBe(fill);
});

test("right-clicking a recent page opens the Osionos context menu", async ({ page }) => {
  test.setTimeout(120_000);
  await bootExplorer(page);
  await visitTwoPages(page);
  await page.evaluate(() => globalThis.__perfSeedFolder(40));
  await explorerRow(page, "perf-folder").click();

  await pageRow(page, "Project Roadmap").click({ button: "right" });
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: "Rename", exact: true })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Duplicate", exact: true })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Copy path", exact: true })).toBeVisible();

  const sidebar = page.locator(`${FILES} nav[aria-label="Pages"]`);
  expect(await sidebar.evaluate((nav) => nav.scrollHeight > nav.clientHeight)).toBe(true);
  await sidebar.evaluate((nav) => { nav.scrollTop = nav.scrollHeight; });
  await expect(menu).toBeVisible();
});

// One native scroll surface for Recents and Files (f2bbb6d2f), and the tree virtualized against
// it: before, a 5 000-row database mounted all 5 001 lines in the sidebar (rows smoke, 2026-12-09).
test("sidebar files scroll with Recents and mount only the lines in view", async ({ page }) => {
  test.setTimeout(120_000);
  await bootExplorer(page);
  await visitTwoPages(page);
  await page.evaluate(() => globalThis.__perfSeedFolder(200));
  await explorerRow(page, "perf-folder").click();

  const sidebar = page.locator(`${FILES} nav[aria-label="Pages"]`);
  await expect(treeRow(page, "file-0000.ts")).toBeVisible();
  const metrics = await sidebar.evaluate((nav) => {
    const row = nav.querySelector('[role="treeitem"]');
    const scrollAreas = [];
    for (let el = row; el && nav.contains(el); el = el.parentElement) {
      const overflowY = getComputedStyle(el).overflowY;
      if (overflowY === "auto" || overflowY === "scroll") scrollAreas.push(el);
      if (el === nav) break;
    }
    return { scrollAreas: scrollAreas.length, navScrolls: scrollAreas.includes(nav), mounted: nav.querySelectorAll('[role="treeitem"]').length };
  });
  expect(metrics.scrollAreas).toBe(1);
  expect(metrics.navScrolls).toBe(true);
  expect(metrics.mounted).toBeLessThan(200);
  await sidebar.evaluate((nav) => { nav.scrollTop = nav.scrollHeight; });
  await expect(treeRow(page, "file-0199.ts")).toBeVisible();
});

test("nesting indents by the page row's step, from the page row's gutter", async ({ page }) => {
  test.setTimeout(120_000);
  await bootExplorer(page);
  await visitTwoPages(page);
  await page.evaluate(() => globalThis.__perfSeedFolder(3));
  await treeRow(page, "perf-folder").click();
  const child = treeRow(page, "file-0000.ts");
  await expect(child).toBeVisible();
  // The seeded folder lands inside the Private section, the one root-level row.
  const [section, folder, nested, kit] = [await read(treeRow(page, "Private"), ["paddingLeft"]), await read(treeRow(page, "perf-folder"), ["paddingLeft"]), await read(child, ["paddingLeft"]), await read(pageRow(page, "Getting Started"), ["paddingLeft"])];
  expect(section.paddingLeft).toBe(kit.paddingLeft);
  expect(parseFloat(folder.paddingLeft) - parseFloat(section.paddingLeft)).toBe(12);
  expect(parseFloat(nested.paddingLeft) - parseFloat(folder.paddingLeft)).toBe(12);
});

test("a focused tree row shows the global focus ring, fully inside the scroller", async ({ page }) => {
  test.setTimeout(120_000);
  await bootExplorer(page);
  await visitTwoPages(page);
  const ring = (el) => el.evaluate((node) => {
    const css = getComputedStyle(node);
    let clip = node.parentElement;
    while (getComputedStyle(clip).overflowX === "visible") clip = clip.parentElement;
    const scroller = clip.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    const reach = parseFloat(css.outlineWidth) + parseFloat(css.outlineOffset);
    return { style: css.outlineStyle, width: css.outlineWidth, left: box.left - reach - scroller.left, right: scroller.right - (box.right + reach) };
  });
  await page.keyboard.press("Tab");
  const row = explorerRow(page, "Getting Started");
  const button = page.locator(FILES).getByRole("button", { name: /Getting Started/ }).first();
  await row.focus();
  const treeRing = await ring(row);
  await button.focus();
  const pageRing = await ring(button);
  expect(treeRing.style).toBe("solid");
  expect(treeRing.width).toBe(pageRing.width);
  // The li is as wide as its overflow:auto scroller: an outside ring would be cut off at both sides.
  expect(treeRing.left).toBeGreaterThanOrEqual(0);
  expect(treeRing.right).toBeGreaterThanOrEqual(0);
});

test("section labels and the toolbar follow the sidebar's sentence-case style", async ({ page }) => {
  test.setTimeout(120_000);
  await bootExplorer(page);
  await visitTwoPages(page);
  const look = ["textTransform", "letterSpacing", "fontWeight", "fontSize", "color"];
  const recents = await read(page.locator(FILES).getByRole("button", { name: "Recents", exact: true }).locator("span").first(), look);
  const files = await read(page.locator(`${FILES} [data-section-label]`, { hasText: "Files" }), look);
  expect(files).toEqual(recents);
  expect(files).toMatchObject({ textTransform: "none", letterSpacing: "normal", fontWeight: "500" });
  expect(files.color).toBe(await tokenValue(page, "color", "--osio-fg-muted"));

  const toolbar = page.getByRole("toolbar", { name: "Workspace files actions" });
  for (const button of await toolbar.getByRole("button").all()) {
    expect(await button.getAttribute("title")).toBeNull();
    const box = await button.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(24);
    expect(box.height).toBeGreaterThanOrEqual(24);
  }
});

test("the view switch is a segmented track with a raised selected segment", async ({ page }) => {
  test.setTimeout(120_000);
  await bootExplorer(page);
  const tree = page.locator(FILES).getByRole("button", { name: "Tree", exact: true });
  const gallery = page.locator(FILES).getByRole("button", { name: "Gallery", exact: true });
  await expect(tree).toHaveAttribute("aria-pressed", "true");
  expect((await read(tree, ["backgroundColor"])).backgroundColor).toBe(await tokenValue(page, "background-color", "--osio-bg-surface"));
  expect((await read(tree, ["height"])).height).toBe(await tokenValue(page, "height", "--osio-control-h-sm"));
  expect((await read(gallery, ["backgroundColor"])).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  expect((await read(tree.locator("xpath=.."), ["backgroundColor"])).backgroundColor).toBe(await tokenValue(page, "background-color", "--osio-bg-subtle"));
});

test("the inline new-file field opens inside its row without moving the lines below it", async ({ page }) => {
  test.setTimeout(120_000);
  await bootExplorer(page);
  const first = explorerRow(page, "Getting Started");
  const before = (await first.boundingBox()).y;
  await page.getByRole("button", { name: "New file", exact: true }).first().click();
  const input = page.locator('[role="tree"] input');
  await expect(input).toBeVisible();
  const row = await input.locator("xpath=..").boundingBox();
  const rowHeight = await tokenValue(page, "height", "--osio-control-h-xs");
  expect(row.height).toBe(28);
  expect((await input.boundingBox()).height).toBe(parseFloat(rowHeight));
  expect(await read(input, ["borderTopLeftRadius"])).toEqual({ borderTopLeftRadius: await tokenValue(page, "border-top-left-radius", "--osio-field-radius") });
  await expect(first).toBeVisible();
  expect((await first.boundingBox()).y - before).toBe(28);
});

const codeToken = (el, property, token) =>
  el.evaluate((node, [cssProperty, name]) => {
    const probe = document.createElement("div");
    probe.style.setProperty(cssProperty, `var(${name})`);
    node.closest("[data-code-theme]").append(probe);
    const value = getComputedStyle(probe).getPropertyValue(cssProperty);
    probe.remove();
    return value;
  }, [property, token]);

for (const mode of ["light", "dark"]) {
  // The offline build has no hosted sandbox, so the dock's terminal is this computer's (de444432);
  // with no ASAP Connector answering, its state block is what the dock shows.
  test(`the offline terminal state is a muted icon, a title and a kit Try again button on the code palette (${mode})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript((value) => localStorage.setItem("osionos:theme-mode", value), mode);
    await bootExplorer(page);
    await page.getByTestId("workbench-statusbar").getByRole("button", { name: "Panel", exact: true }).click();
    const state = page.getByTestId("workbench-dock").getByRole("status").filter({ hasText: /this computer/, has: page.getByRole("button", { name: "Try again" }) });
    await expect(state).toBeVisible({ timeout: 30_000 });
    await expect(state.locator("svg").first()).toBeVisible();
    const retry = state.getByRole("button", { name: "Try again" });
    expect((await read(retry, ["height"])).height).toBe(await tokenValue(page, "height", "--osio-control-h-sm"));
    expect((await read(retry, ["borderTopLeftRadius"])).borderTopLeftRadius).toBe(await tokenValue(page, "border-top-left-radius", "--osio-control-radius"));
    // The dock is dark in both themes, so its button must not follow the page theme.
    const look = await read(retry, ["backgroundColor", "color", "borderTopColor"]);
    expect(look.backgroundColor).toBe(await codeToken(retry, "background-color", "--osio-code-chip-bg"));
    expect(look.color).toBe(await codeToken(retry, "color", "--osio-code-fg"));
    expect(look.borderTopColor).toBe(await codeToken(retry, "border-top-color", "--osio-code-border"));
  });
}
