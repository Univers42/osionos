/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherAskBots.spec.mjs                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// L6 (ruling LC22): an "Ask <bot>" launcher row selects that agent and focuses the
// assistant composer; it never sends anything.

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { launcherInput, openLauncher } from "../support/launcher.mjs";

const composer = (page) => page.getByPlaceholder("Ask Binocle…");

test("'>ask' lists one row per agent robot by name", async ({ page, baseURL }) => {
  await openFreshPage(page, baseURL);
  await (await openLauncher(page)).fill(">ask ");
  const results = page.getByRole("listbox", { name: "Results" });
  for (const name of ["Architect", "Writer", "Analyst", "Guide"]) {
    await expect(results.getByRole("option", { name: new RegExp(`^Ask ${name}`) })).toBeVisible();
  }
});

test("Ask Writer opens the assistant with an empty, focused composer and sends nothing", async ({ page, baseURL }) => {
  const sends = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && /\/api\/(agent|chat|ai)\//.test(request.url())) sends.push(request.url());
  });
  await openFreshPage(page, baseURL);
  const input = await openLauncher(page);
  await input.fill(">Ask Writer");
  await expect(page.getByRole("option").first()).toHaveAccessibleName(/^Ask Writer/);
  await input.press("Enter");
  await expect(launcherInput(page)).toBeHidden();
  await expect(composer(page)).toBeFocused({ timeout: 15_000 });
  await expect(composer(page)).toHaveValue("");
  expect(sends).toEqual([]);
});
