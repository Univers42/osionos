/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherWebSuggest.spec.mjs                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// ADR 0114 web suggestions in the browser, against a fake desktop bridge (the real one sends to
// DuckDuckGo from main): nothing is sent before the notice is drawn (LS24), rows follow it
// (LS26), "Turn off" stops every later send (LS30 in the renderer), and a slow answer to older
// text never replaces the newer one (LS7). Caveat: the fake answers in the page, so this proves
// the renderer's side only; main's request log (OSIONOS_SUGGEST_REQUEST_LOG) is not exercised.

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { openLauncher } from "../support/launcher.mjs";

const options = (page) => page.getByRole("listbox", { name: "Results" }).getByRole("option");
const NOTICE = "Words you type here go to duckduckgo.com for suggestions.";

/** A `webSuggest` bridge that logs each send, whether the notice was on screen at that moment,
 *  and answers `<text> forecast` after `slowFor[text]` ms (0 by default). */
function installFakeBridge(page, slowFor = {}) {
  return page.addInitScript(({ notice, slow }) => {
    const log = [];
    Object.assign(window, { __suggestLog: log });
    window.osionosDesktop = {
      webSuggest: {
        query: (engineId, text, queryId) => {
          log.push({ engineId, text, noticeDrawn: document.body.textContent.includes(notice) });
          return new Promise((resolve) => setTimeout(() => resolve({ queryId, suggestions: [text, `${text} forecast`] }), slow[text] ?? 0));
        },
        cancel: () => undefined,
      },
    };
  }, { notice: NOTICE, slow: slowFor });
}

const sent = (page) => page.evaluate(() => window.__suggestLog);

test.describe("launcher web suggestions", () => {
  test("LS24/LS26/LS30: no send before the notice, rows after it, none once turned off", async ({ page, baseURL }) => {
    await installFakeBridge(page);
    await openFreshPage(page, baseURL);
    const input = await openLauncher(page);
    await input.pressSequentially("zebrafish");
    await expect(options(page).filter({ hasText: NOTICE })).toBeVisible();
    await expect(options(page).filter({ hasText: "Search the web for “zebrafish forecast”" })).toBeVisible();
    const before = await sent(page);
    expect(before.length).toBeGreaterThan(0);
    expect(before.every((entry) => entry.noticeDrawn && entry.engineId === "duckduckgo")).toBe(true);
    await expect(options(page).filter({ hasText: "Search the web for “zebrafish”" })).toHaveCount(1);

    await options(page).filter({ hasText: NOTICE }).click();
    const count = before.length;
    const again = await openLauncher(page);
    await again.pressSequentially("quokka");
    await page.waitForTimeout(600);
    expect((await sent(page)).length).toBe(count);
    await expect(options(page).filter({ hasText: NOTICE })).toHaveCount(0);
    await expect(options(page).filter({ hasText: "forecast" })).toHaveCount(0);
  });

  test("LS7: a slow answer to older text never replaces the newer text's rows", async ({ page, baseURL }) => {
    await installFakeBridge(page, { zebrafish: 900 });
    await page.addInitScript(() => localStorage.setItem("osionos:launcher:web-suggest:noticed", "1"));
    await openFreshPage(page, baseURL);
    const input = await openLauncher(page);
    await input.pressSequentially("zebrafish");
    await expect.poll(async () => (await sent(page)).at(-1)?.text).toBe("zebrafish");
    await input.pressSequentially("q");
    await expect(options(page).filter({ hasText: "Search the web for “zebrafishq forecast”" })).toBeVisible();
    await page.waitForTimeout(1200);
    await expect(options(page).filter({ hasText: "Search the web for “zebrafish forecast”" })).toHaveCount(0);
    await expect(options(page).filter({ hasText: "Search the web for “zebrafishq forecast”" })).toBeVisible();
  });
});
