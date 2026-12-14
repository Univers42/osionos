/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherWeb.spec.mjs                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0111 through the launcher on the web build: a typed address opens a web tab whose frame
// carries the pinned sandbox, and words offer "Search the web" without taking Enter from a page.
// The framed site and the search window are both intercepted: no external site is reached.

import { expect, test } from "@playwright/test";

import { clearAndTypePageTitle, createNewWorkspacePage, openFreshPage, pageTitleEditor } from "../../browser/core/app.mjs";
import { launcherInput, openLauncher } from "../support/launcher.mjs";

const options = (page) => page.getByRole("listbox", { name: "Results" }).getByRole("option");

const FRAME_ORIGIN = "https://frame.osionos.test";
const PINNED_SANDBOX = "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-presentation";

test.describe("launcher web rows", () => {
  test("an address opens a sandboxed web tab, and the launcher opens and closes over it", async ({ page, baseURL }) => {
    await page.route(`${FRAME_ORIGIN}/**`, (route) => route.fulfill({ contentType: "text/html", body: "<title>Frame</title><h1>Framed page</h1>" }));
    await openFreshPage(page, baseURL);
    const input = await openLauncher(page);
    await input.fill(`${FRAME_ORIGIN}/hello`);
    await expect(options(page).first()).toHaveAccessibleName(new RegExp(`^Open ${FRAME_ORIGIN}/hello`, "u"));
    await input.press("Enter");
    const frame = page.locator(`iframe[src="${FRAME_ORIGIN}/hello"]`);
    await expect(frame).toHaveAttribute("sandbox", PINNED_SANDBOX);
    await expect(page.frameLocator(`iframe[src="${FRAME_ORIGIN}/hello"]`).getByRole("heading", { name: "Framed page" })).toBeVisible();
    const again = await openLauncher(page);
    await again.press("Escape");
    await expect(launcherInput(page)).toBeHidden();
    await expect(frame).toBeVisible();
  });

  test("words offer Search the web with the engine host, after a page that matches", async ({ page, baseURL }) => {
    await page.addInitScript(() => {
      window.__opened = [];
      window.open = (...args) => {
        window.__opened.push(args);
        return null;
      };
    });
    await openFreshPage(page, baseURL);
    await clearAndTypePageTitle(page, "Walrus harbour notes");
    await createNewWorkspacePage(page);
    await expect(pageTitleEditor(page)).not.toHaveValue("Walrus harbour notes");
    const input = await openLauncher(page);
    await input.fill("Walrus harbour notes");
    await expect(options(page).first()).toHaveAccessibleName(/^Walrus harbour notes/u);
    const web = options(page).filter({ hasText: "Search the web for “Walrus harbour notes”" });
    await expect(web).toContainText("duckduckgo.com");
    await web.click();
    await expect.poll(() => page.evaluate(() => window.__opened)).toEqual([
      ["https://duckduckgo.com/?q=Walrus%20harbour%20notes", "_blank", "noopener"],
    ]);
  });
});
