/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   pageProperties.spec.mjs                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 15:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 15:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A page's properties used to be native <select> and date controls, which
// ignore the palette, the radius and the theme. They now use the kit's
// Dropdown, the chip recipe and the field recipe, and these tests pin that:
// no native select, a keyboard path that persists, pill chips, and a date
// field that follows the app's theme rather than the OS's.

import { expect, test } from "@playwright/test";

import { openFreshPage, openPageMenuPanel, waitForRenderStability, shown } from "../../browser/core/app.mjs";

const PROPERTIES = [
  { key: "stage", label: "Stage", type: "select", value: "", options: ["Todo", "Doing", "Done"] },
  { key: "tags", label: "Tags", type: "multi_select", value: ["alpha", "beta"], options: ["alpha", "beta", "gamma"] },
  { key: "due", label: "Due", type: "date", value: "2026-10-01" },
];

const properties = (page) => page.getByRole("group", { name: "Page properties" });

/** Gives the open page the properties above, as a page imported from a database has them. */
async function seedProperties(page, seed = PROPERTIES) {
  await page.evaluate(async (seed) => {
    const { usePageStore } = await import("/src/store/usePageStore.ts");
    const store = usePageStore.getState();
    store.patchPage(store.activePage?.id, { properties: seed });
  }, seed);
  await waitForRenderStability(page);
}

async function openWithProperties(page, baseURL) {
  await openFreshPage(page, baseURL);
  await seedProperties(page);
  await expect(properties(page).getByRole("combobox", { name: "Stage" })).toBeVisible();
}

const computed = (locator, property) =>
  locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

test.describe("page properties", () => {
  test("no property is edited through a native select", async ({ page, baseURL }) => {
    await openWithProperties(page, baseURL);
    await expect(page.locator("select")).toHaveCount(0);
    await expect(shown(page, ".osionos-page-properties select")).toHaveCount(0);
    await expect(properties(page).locator("select")).toHaveCount(0);
  });

  test("a select property is chosen from the keyboard, and the choice survives a reload", async ({ page, baseURL }) => {
    await openWithProperties(page, baseURL);
    const stage = properties(page).getByRole("combobox", { name: "Stage" });
    await stage.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(stage).toHaveText("Doing");
    await expect(stage).toBeFocused();

    await page.evaluate(async () => {
      const { flushScheduledPagesCachePersist } = await import("/src/store/pageStore.helpers.ts");
      flushScheduledPagesCachePersist();
    });
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(properties(page).getByRole("combobox", { name: "Stage" })).toHaveText("Doing");
  });

  test("Escape closes the list and leaves the value as it was", async ({ page, baseURL }) => {
    await openWithProperties(page, baseURL);
    const stage = properties(page).getByRole("combobox", { name: "Stage" });
    await stage.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(stage).not.toHaveText("Todo");
  });

  test("multi-select values are pill chips, and removing one keeps the rest", async ({ page, baseURL }) => {
    await openWithProperties(page, baseURL);
    const chips = properties(page).locator(".osio-chip");
    await expect(chips).toHaveText(["alpha", "beta"]);
    expect(await computed(chips.first(), "border-top-left-radius")).toBe("9999px");
    await properties(page).getByRole("button", { name: "Remove alpha" }).click();
    await expect(chips).toHaveText(["beta"]);
  });

  test("relation chips are pills and the Relate picker is the overlay surface", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await seedProperties(page, [{ key: "related", label: "Related", type: "relation", value: ["page-that-no-longer-exists"] }]);
    const chip = properties(page).locator(".osio-chip");
    await expect(chip).toHaveCount(1);
    expect(await computed(chip, "border-top-left-radius")).toBe("9999px");
    const removeBox = await properties(page).getByRole("button", { name: /^Remove relation/ }).boundingBox();
    expect(removeBox.height).toBeGreaterThanOrEqual(24);

    await properties(page).getByRole("button", { name: "Relate" }).click();
    const picker = page.getByTestId("relation-picker");
    await expect(picker).toBeVisible();
    const reference = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.className = "osio-surface-overlay";
      document.body.append(probe);
      const style = getComputedStyle(probe);
      const look = { radius: style.borderTopLeftRadius, shadow: style.boxShadow };
      probe.remove();
      return look;
    });
    const panel = picker.locator("xpath=..");
    expect(await computed(panel, "border-top-left-radius")).toBe(reference.radius);
    // The kit Popover's Tailwind shadow stacks four empty ring layers in front of
    // the real one; they paint nothing, so compare the layers that do.
    const painted = (shadow) => shadow.replaceAll("rgba(0, 0, 0, 0) 0px 0px 0px 0px, ", "");
    expect(painted(await computed(panel, "box-shadow"))).toBe(painted(reference.shadow));
  });

  test("the Relate picker takes focus, and Escape or an outside click closes it", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await seedProperties(page, [{ key: "related", label: "Related", type: "relation", value: [] }]);
    const relate = properties(page).getByRole("button", { name: "Relate" });
    const picker = page.getByTestId("relation-picker");

    await relate.click();
    await expect(picker.getByRole("button").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(picker).toHaveCount(0);
    await expect(relate).toBeFocused();

    await relate.click();
    await expect(picker).toBeVisible();
    await properties(page).getByText("Related", { exact: true }).click();
    await expect(picker).toHaveCount(0);
  });

  test("a multi-select option is added from the dropdown", async ({ page, baseURL }) => {
    await openWithProperties(page, baseURL);
    const add = properties(page).getByRole("combobox", { name: "Add to Tags" });
    await add.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("option")).toHaveText(["gamma"]);
    await page.keyboard.press("Enter");
    await expect(properties(page).locator(".osio-chip")).toHaveText(["alpha", "beta", "gamma"]);
  });

  test("a chosen select value is a pill chip", async ({ page, baseURL }) => {
    await openWithProperties(page, baseURL);
    const stage = properties(page).getByRole("combobox", { name: "Stage" });
    await stage.click();
    await page.getByRole("option", { name: "Doing" }).click();
    await expect(stage).toHaveText("Doing");
    expect(await computed(stage, "border-top-left-radius")).toBe("9999px");
    expect(await computed(stage, "height")).toBe("22px");
  });

  test("on a phone the open lists stay attached to their triggers", async ({ page, baseURL }) => {
    await openWithProperties(page, baseURL);
    // Resized after the page exists: the phone layout opens on Home, not on the new page.
    await page.setViewportSize({ width: 390, height: 844 });
    for (const name of ["Stage", "Add to Tags"]) {
      const trigger = properties(page).getByRole("combobox", { name });
      await trigger.focus();
      await page.keyboard.press("Enter");
      const list = page.getByRole("listbox");
      await expect(list).toBeVisible();
      // The resize re-mounts the page in the phone shell; mid-swap the list has no box yet.
      await expect.poll(async () => (await list.boundingBox())?.x ?? 0).toBeGreaterThan(0);
      const [listBox, triggerBox] = [await list.boundingBox(), await trigger.boundingBox()];
      expect(Math.abs(listBox.x - triggerBox.x)).toBeLessThanOrEqual(2);
      expect(listBox.x + listBox.width).toBeLessThanOrEqual(390);
      await page.keyboard.press("Escape");
      await expect(list).toHaveCount(0);
    }
  });

  for (const mode of ["light", "dark"]) {
    test(`the date field is a field recipe and follows the ${mode} theme`, async ({ page, baseURL }) => {
      await page.addInitScript((stored) => localStorage.setItem("osionos:theme-mode", stored), mode);
      await page.emulateMedia({ colorScheme: mode === "light" ? "dark" : "light" });
      await openWithProperties(page, baseURL);
      const due = properties(page).getByLabel("Due", { exact: true });
      await expect(due).toHaveAttribute("type", "date");
      await expect(due).toHaveClass(/osio-field/);
      expect(await computed(due, "color-scheme")).toBe(mode);
      expect(await computed(due, "border-top-left-radius")).toBe("8px");
      expect(await computed(due, "height")).toBe("28px");
    });
  }

  // The recipe's 32px field made the Due row taller than the others and, with its
  // native width, ran under the remove button on a phone.
  test("the date field is the row height and stays left of the remove button on a phone", async ({ page, baseURL }) => {
    await openWithProperties(page, baseURL);
    const due = properties(page).getByLabel("Due", { exact: true });
    const rowOf = (locator) => locator.locator("xpath=ancestor::div[contains(@class,'group')][1]");
    const stageRow = rowOf(properties(page).getByRole("combobox", { name: "Stage" }));
    const dueRow = rowOf(due);
    expect((await dueRow.boundingBox()).height).toBe((await stageRow.boundingBox()).height);

    await page.setViewportSize({ width: 390, height: 844 });
    const remove = dueRow.getByRole("button", { name: "Remove property" });
    // The resize re-mounts the page inside the phone shell (b72f773d7); mid-swap the
    // field has no box, so that reads as "not yet" instead of throwing out of the poll.
    await expect.poll(async () => {
      const [field, button] = [await due.boundingBox(), await remove.boundingBox()];
      if (!field || !button) return Number.NaN;
      return button.x - (field.x + field.width);
    }).toBeGreaterThan(0);
    expect((await due.boundingBox()).height).toBe(28);
  });
});

test.describe("page configuration menu", () => {
  test("More › Translate lists the languages and picking one keeps the menu open", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    const more = await openPageMenuPanel(page, "more");
    const translate = more.getByTestId("page-menu-translate");
    await translate.click();
    const languages = page.getByTestId("page-menu-translate-panel");
    // More opened on the left of the menu; the nested list keeps going left
    // instead of landing on top of the menu.
    const [moreBox, languagesBox] = [await more.boundingBox(), await languages.boundingBox()];
    expect(languagesBox.x + languagesBox.width).toBeLessThanOrEqual(moreBox.x);
    // First row on the Translate row; a list taller than the room below slides up
    // to the viewport margin (MenuSubmenu), which the Background row above More now causes at 960 px.
    const rowTop = (await translate.boundingBox()).y - 5;
    const lowestTop = page.viewportSize().height - languagesBox.height - 8;
    expect(Math.abs(languagesBox.y - Math.min(rowTop, lowestTop))).toBeLessThanOrEqual(1);
    await languages.getByRole("button", { name: "German", exact: true }).click();
    await expect(translate).toContainText("German");
    await expect(languages.getByRole("button", { name: "German", exact: true }).locator("svg")).toHaveCount(1);
    await expect(page.getByTestId("page-config-menu")).toBeVisible();
  });
  test("Escape closes only the language list and puts focus back on Translate", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    const more = await openPageMenuPanel(page, "more");
    const translate = more.getByTestId("page-menu-translate");
    await translate.focus();
    await page.keyboard.press("Enter");
    const languages = page.getByTestId("page-menu-translate-panel");
    await expect(languages.getByRole("button").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(languages).toHaveCount(0);
    await expect(more).toBeVisible();
    await expect(translate).toBeFocused();
  });
});
