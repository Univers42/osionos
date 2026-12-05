/* ************************************************************************** */
/*  rail.mjs — reach an activity-rail destination, on the rail or in "More"   */
/* ************************************************************************** */

// The rail draws only its primary destinations; the rest sit in its "More" menu
// (src/widgets/activity-rail/model/railItems.ts `primary`). Specs ask for a destination
// by name and this decides where it lives, so moving an item between the two never
// touches a spec.

const MORE_TRIGGER = /^More( \(\d+ new\))?$/;

export const activityRail = (page) => page.getByRole("tablist", { name: "Activity bar" });
export const railMoreMenu = (page) => page.getByRole("menu", { name: "More destinations" });

/** The destination's control: its rail tab when primary, else its More menu row (the menu
 *  is opened for it). Same accessible name in both places, badge suffix included. */
export async function railItem(page, name, { exact = true } = {}) {
  const rail = activityRail(page);
  await rail.waitFor();
  const tab = rail.getByRole("tab", { name, exact });
  if (await tab.count()) return tab;
  const menu = railMoreMenu(page);
  if (!(await menu.isVisible())) await rail.getByRole("tab", { name: MORE_TRIGGER }).click();
  return menu.getByRole("menuitem", { name, exact });
}

export async function openRailItem(page, name, options) {
  await (await railItem(page, name, options)).click();
}

/** Escape closes the More menu (and hands focus back to its trigger) before the spec
 *  clicks whatever the menu was covering. */
export async function closeRailMore(page) {
  await page.keyboard.press("Escape");
  await railMoreMenu(page).waitFor({ state: "hidden" });
}
