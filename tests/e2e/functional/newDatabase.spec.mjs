// "New database" (groot ADR 0087 B1): every entry point (the compose menu, the launcher and the
// slash menu) opens a full-page database already laid out as the chosen template, and the
// launcher's "New database in <page>" files it under the open page. Text goes in with
// keyboard.type, as a user types it.

import { expect, test } from "@playwright/test";

import {
  activateFirstEditor, clearAndTypePageTitle, openFreshPage, openSlashMenuFromEditor, slashCommandEntry,
} from "../../browser/core/app.mjs";
import { openLauncher } from "../support/launcher.mjs";

/** What each template looks like once its page opens. */
const LAID_OUT = {
  table: (page) => page.getByRole("grid", { name: /Untitled database table/ }),
  board: (page) => page.getByRole("button", { name: "Add card to In progress" }),
  calendar: (page) => page.getByRole("radiogroup", { name: "Calendar mode" }),
  gallery: (page) => page.getByTestId("gallery-new-page"),
};

const COMPOSE = { table: "Database", board: "Board database", calendar: "Calendar database", gallery: "Gallery database" };
const LAUNCHER = { table: "New database", board: "New database: Board", calendar: "New database: Calendar", gallery: "New database: Gallery" };

async function runFromLauncher(page, label) {
  await openLauncher(page);
  await page.keyboard.type(label);
  await page.getByRole("listbox", { name: "Results" }).getByRole("option", { name: new RegExp(`^${label}`) }).first().click();
}

test.describe("New database", () => {
  for (const [template, label] of Object.entries(COMPOSE)) {
    test(`compose menu: ${label} opens a ${template}`, async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await page.getByRole("button", { name: "New…" }).click();
      await page.getByTestId("compose-menu").getByRole("button", { name: label, exact: true }).click();
      await expect(LAID_OUT[template](page).first()).toBeVisible();
    });
  }

  for (const [template, label] of Object.entries(LAUNCHER)) {
    test(`launcher: ${label} opens a ${template}`, async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await runFromLauncher(page, label);
      await expect(LAID_OUT[template](page).first()).toBeVisible();
    });
  }

  test("launcher: New database in <page> files it under the open page", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await clearAndTypePageTitle(page, "Roadmap");
    await runFromLauncher(page, "New database in Roadmap");
    await expect(LAID_OUT.table(page).first()).toBeVisible();
    const roadmap = page.getByRole("treeitem", { name: /^Roadmap/ });
    await expect(roadmap).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator('[role="treeitem"][aria-level="2"]', { hasText: "Untitled database" })).toHaveCount(0);
    await roadmap.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator('[role="treeitem"][aria-level="3"]', { hasText: "Untitled database" })).toBeVisible();
  });

  for (const template of ["board", "calendar", "gallery"]) {
    test(`slash menu: ${template} database`, async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, `/${template} database`);
      await slashCommandEntry(page, `${COMPOSE[template]}`).click();
      await expect(LAID_OUT[template](page).first()).toBeVisible();
    });
  }
});
