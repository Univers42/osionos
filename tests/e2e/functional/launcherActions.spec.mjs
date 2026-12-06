/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherActions.spec.mjs                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// L3: the action panel ⌘K opens inside the launcher (ruling LC6, LC17).

import { expect, test } from "@playwright/test";

import { clearAndTypePageTitle, createNewWorkspacePage, openFreshPage, pageTitleEditor } from "../../browser/core/app.mjs";
import { launcherInput, openLauncher } from "../support/launcher.mjs";

const results = (page) => page.getByRole("listbox", { name: "Results" });
const actionList = (page, title) => page.getByRole("listbox", { name: `Actions for ${title}` });

/** A fresh page titled `title`, left behind for another page so opening it is visible. */
async function pageBehind(page, baseURL, title, query = "") {
  await openFreshPage(page, `${baseURL}${query}`);
  await clearAndTypePageTitle(page, title);
  await createNewWorkspacePage(page);
  await expect(pageTitleEditor(page)).not.toHaveValue(title);
}

/** Opens the launcher on `title`'s row and its action panel; returns the launcher input. */
async function openActions(page, title) {
  const input = await openLauncher(page);
  await input.fill(title);
  await expect(results(page).getByRole("option").first()).toHaveAccessibleName(new RegExp(`^${title}`));
  await input.press("Control+k");
  await expect(actionList(page, title)).toBeVisible();
  return input;
}

for (const [flag, query] of [["on", ""], ["off", "?osio.automations=0"]]) {
  test(`LC17: with automations ${flag}, ⌘K toggles the panel and keeps the query; Escape closes it first (LC6)`, async ({ page, baseURL }) => {
    const title = `Zq panel ${flag}`;
    await pageBehind(page, baseURL, title, query);
    const input = await openActions(page, title);
    await expect(input).toHaveValue(title);
    await page.keyboard.press("Control+k");
    await expect(actionList(page, title)).toBeHidden();
    await expect(input).toBeFocused();
    await expect(input).toHaveValue(title);
    await input.press("Control+k");
    await page.keyboard.type("split");
    await expect(actionList(page, title).getByRole("option")).toHaveText([/^Open in split/]);
    await page.keyboard.press("Escape");
    await expect(actionList(page, title)).toBeHidden();
    await expect(input).toBeFocused();
    await expect(input).toHaveValue(title);
    await page.keyboard.press("Escape");
    await expect(launcherInput(page)).toBeHidden();
  });
}

test("LC17: Enter in the panel runs its first action, Open", async ({ page, baseURL }) => {
  const title = "Zq panel open";
  await pageBehind(page, baseURL, title);
  await openActions(page, title);
  await expect(actionList(page, title).getByRole("option").first()).toHaveText(/^Open/);
  await page.keyboard.press("Enter");
  await expect(launcherInput(page)).toBeHidden();
  await expect(pageTitleEditor(page)).toHaveValue(title);
});

test("LC17: a refused clipboard write on Copy link shows an error toast", async ({ page, baseURL }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new DOMException("denied", "NotAllowedError"));
  });
  const title = "Zq panel copy";
  await pageBehind(page, baseURL, title);
  await openActions(page, title);
  await page.keyboard.type("copy");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Could not copy the link. Allow clipboard access and try again.")).toBeVisible();
});

test("Rename asks for the name in the panel and renames the page", async ({ page, baseURL }) => {
  const title = "Zq panel rename";
  await openFreshPage(page, baseURL);
  await clearAndTypePageTitle(page, title);
  await openActions(page, title);
  await page.keyboard.type("rename");
  await page.keyboard.press("Enter");
  const name = page.getByRole("textbox", { name: "New page name" });
  await expect(name).toBeFocused();
  await expect(name).toHaveValue(title);
  await page.keyboard.type("Zq panel renamed");
  await page.keyboard.press("Enter");
  await expect(launcherInput(page)).toBeHidden();
  await expect(pageTitleEditor(page)).toHaveValue("Zq panel renamed");
});

test("Add to favourites flips to Remove from favourites", async ({ page, baseURL }) => {
  const title = "Zq panel favourite";
  await pageBehind(page, baseURL, title);
  await openActions(page, title);
  await page.keyboard.type("favourites");
  await expect(actionList(page, title).getByRole("option")).toHaveText([/^Add to favourites/]);
  await page.keyboard.press("Enter");
  await expect(launcherInput(page)).toBeHidden();
  await openActions(page, title);
  await expect(actionList(page, title).getByRole("option").last()).toHaveText(/^Remove from favourites/);
});
