/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherFallbacks.spec.mjs                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// L5: the calculator answer and the fallback rows that end every typed root
// search (ruling LC19–LC20).

import { expect, test } from "@playwright/test";

import { clearAndTypePageTitle, createNewWorkspacePage, openFreshPage, pageTitleEditor } from "../../browser/core/app.mjs";
import { openLauncher } from "../support/launcher.mjs";
import { quietFor, recordRequestsCarrying } from "../support/requestRecorder.mjs";

const options = (page) => page.getByRole("listbox", { name: "Results" }).getByRole("option");
const composer = (page) => page.getByPlaceholder("Ask Binocle…");

test.describe("launcher fallbacks and calculator", () => {
  test("LC19: a page titled like arithmetic keeps Enter; the answer follows it", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await clearAndTypePageTitle(page, "2026-12-05");
    await createNewWorkspacePage(page);
    await expect(pageTitleEditor(page)).not.toHaveValue("2026-12-05");
    const input = await openLauncher(page);
    await input.fill("2026-12-05");
    await expect(options(page).first()).toHaveAccessibleName(/^2026-12-05/);
    await expect(options(page).nth(1)).toHaveAccessibleName(/^2009/);
    await input.press("Enter");
    await expect(pageTitleEditor(page)).toHaveValue("2026-12-05");
  });

  test("LC19: with no page match the answer leads and Enter copies it", async ({ page, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openFreshPage(page, baseURL);
    const input = await openLauncher(page);
    await input.fill("6 × 7");
    await expect(options(page).first()).toHaveAccessibleName(/^42/);
    await input.press("Enter");
    await expect(page.getByText("Copied 42")).toBeVisible();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("42");
  });

  test("LC19: a refused clipboard write shows an error toast", async ({ page, baseURL }) => {
    await page.addInitScript(() => {
      navigator.clipboard.writeText = () => Promise.reject(new DOMException("denied", "NotAllowedError"));
    });
    await openFreshPage(page, baseURL);
    const input = await openLauncher(page);
    await input.fill("1+1");
    await expect(options(page).first()).toHaveAccessibleName(/^2/);
    await input.press("Enter");
    await expect(page.getByText("Could not copy the result")).toBeVisible();
  });

  test("LC20: Ask Binocle fills the composer unsent, with no page attached", async ({ page, baseURL }) => {
    const token = "zq7fallback";
    const carried = await recordRequestsCarrying(page, baseURL, token);
    await openFreshPage(page, baseURL);
    const input = await openLauncher(page);
    await input.fill(`plan ${token}`);
    await options(page).filter({ hasText: /^Ask Binocle/ }).click();
    await expect(composer(page)).toHaveValue(`plan ${token}`, { timeout: 15_000 });
    await expect(page.getByTestId("ai-context-chips")).toHaveCount(0);
    await quietFor(page);
    // The root search may look the text up; nothing else may carry it (no run POST).
    expect(carried.filter((path) => !path.endsWith("/search"))).toEqual([]);
  });

  test("LC20: Create page runs only from its own row", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    const input = await openLauncher(page);
    await input.fill("Zebra plans");
    const create = options(page).filter({ hasText: "Create page “Zebra plans”" });
    await expect(create).toBeVisible();
    await expect(options(page).first()).not.toHaveAccessibleName(/^Create page/);
    await create.click();
    await expect(pageTitleEditor(page)).toHaveValue("Zebra plans");
  });

  test("LC20: Search messages refines to '#', and is absent where '#' is not a mode", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    const input = await openLauncher(page);
    await input.fill("roadmap");
    await options(page).filter({ hasText: "Search messages for “roadmap”" }).click();
    await expect(input).toHaveValue("#roadmap");
    await expect(page.locator("[data-palette-mode]")).toHaveAttribute("data-palette-mode", "messages");

    await page.evaluate(() => localStorage.setItem("osio.search.unified", "0"));
    await page.reload();
    const again = await openLauncher(page);
    await again.fill("roadmap");
    await expect(options(page).filter({ hasText: /^Ask Binocle/ })).toBeVisible();
    await expect(options(page).filter({ hasText: /^Search messages/ })).toHaveCount(0);
  });
});
