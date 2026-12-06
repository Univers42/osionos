/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   workflows.spec.mjs                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Workflows (H5): a custom automation is a launcher row that runs its steps in order. An
// unknown step id is dropped at load, never run (HC38). A workflow with a destructive step
// stays out of root search and confirms before that step; a refusal stops the rest (HC39).

import { expect, test } from "@playwright/test";

import { launcherInput, openLauncher } from "../support/launcher.mjs";

const KEY = "osionos:settings:automations";
const workflow = (id, name, commandIds) => ({
  id, name, enabled: true, trigger: { type: "keyboard", combo: "", when: "always" },
  actions: commandIds.map((commandId) => ({ type: "run_command", commandId })),
});
const SAFE = workflow("wf-safe", "Open my settings", ["no.such.command", "openSettings"]);
const RISKY = workflow("wf-risky", "Wipe then settings", ["delete", "openSettings"]);

const settingsRegion = (page) => page.getByRole("region", { name: "Settings", exact: true });
const results = (page) => page.getByRole("listbox", { name: "Results" });

test.beforeEach(async ({ page, baseURL }) => {
  await page.addInitScript(([key, value]) => {
    if (!sessionStorage.getItem("h5-seeded")) {
      localStorage.setItem(key, value);
      sessionStorage.setItem("h5-seeded", "1");
    }
  }, [KEY, JSON.stringify({ state: { overrides: {}, custom: [SAFE, RISKY] }, version: 0 })]);
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
});

test("a workflow row runs its known steps; the unknown step was dropped, not run", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const input = await openLauncher(page);
  await input.fill("Open my settings");
  const row = results(page).getByRole("option", { name: /^Open my settings/ });
  await expect(row).toBeVisible();
  await row.click();
  await expect(settingsRegion(page)).toBeVisible();
  // The stored copy is never rewritten on load (HC41); the dropped id simply never runs.
  expect(errors).toEqual([]);
});

test("a destructive workflow is not in root search, confirms in '>' mode, and a refusal stops it", async ({ page }) => {
  const input = await openLauncher(page);
  await input.fill("Wipe then settings");
  await expect(results(page).getByRole("option", { name: /^Wipe then settings/ })).toHaveCount(0);

  await input.fill(">Wipe then settings");
  const row = results(page).getByRole("option", { name: /^Wipe then settings/ });
  await expect(row).toBeVisible();
  const asked = [];
  page.once("dialog", (dialog) => { asked.push(dialog.message()); void dialog.dismiss(); });
  await row.click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain('"Delete"');
  await expect(launcherInput(page)).toBeHidden();
  await page.waitForTimeout(300);
  await expect(settingsRegion(page)).toHaveCount(0);
});
