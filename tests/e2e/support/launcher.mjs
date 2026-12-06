/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher.mjs                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher as a user reaches it (LC1): on desktop the top-bar field is a trigger that opens a
// centred dialog holding the search input; on a phone the Search tab shows the input inline.
// Specs that used to fill the always-visible top-bar input open the launcher first.

import { expect } from "@playwright/test";

export const LAUNCHER_INPUT_NAME = "Search pages or run a command";

/** The launcher's search input, wherever it is mounted (dialog on desktop, Search tab on phone). */
export const launcherInput = (page) => page.getByRole("combobox", { name: LAUNCHER_INPUT_NAME });

/** The top-bar button that opens the launcher dialog. */
export const launcherTrigger = (page) => page.getByTestId("launcher-trigger");

/** Opens the launcher unless its input is already on screen, and returns the focused input. */
export async function openLauncher(page) {
  const input = launcherInput(page);
  if (!(await input.isVisible())) await launcherTrigger(page).click();
  // The phone's inline Search-tab input does not grab focus on its own; a user taps it.
  else if (!(await input.evaluate((element) => element === document.activeElement))) await input.click();
  await expect(input).toBeFocused();
  // The input is eager but the list, which owns Tab/Enter/arrows, is a lazy chunk: a key pressed
  // before it mounts reaches no handler (LauncherBody.tsx), so a user-ready launcher has its list.
  await expect(page.locator("#osio-topbar-results")).toBeAttached();
  return input;
}
