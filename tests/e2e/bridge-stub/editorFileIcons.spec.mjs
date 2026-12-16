// ************************************************************************** //
//                                                                            //
//                                                        :::      ::::::::   //
//   editorFileIcons.spec.mjs                             :+:      :+:    :+:   //
//                                                    +:+ +:+         +:+     //
//   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        //
//                                                +#+#+#+#+#+   +#+           //
//   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             //
//   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       //
//                                                                            //
// ************************************************************************** //

// FI-5 / U3 (file-icons ruling 2026-12-15): the desktop files frame (app://files on the
// desktop, the node's /editor/ page here) is another origin. Its explorer must draw the
// Modern pack from SVGs the EDITOR build emitted as hashed static files — the frame can
// read neither the app's IndexedDB nor its blob: URLs. This smoke proves the assets are
// there, served, and drawn as <img> from 'self' under the frame's own CSP.

import { expect, test } from "@playwright/test";

import { openSignedIn } from "../support/bridgeStub.mjs";
import { seedSession } from "../support/bridgeSession.mjs";
import { NODE_ORIGIN, editorPageBuilt, routeFsToNode, startRememberingNode, stubMachineBridge } from "../support/rememberedNode.mjs";

test.beforeEach(() => {
  test.skip(!editorPageBuilt(), "build the editor page first: bash scripts/docker-run.sh build-editor");
  test.setTimeout(300_000);
});

test("FI-5 and FI-16: the files frame draws local Modern assets and follows live pack and override changes", async ({ context, page, baseURL }) => {
  const project = {
    "main.ts": "const a = 1;\n",
    "README.md": "# Preview check\n",
    "Dockerfile": "FROM scratch\n",
    "style.css": "body { margin: 0; }\n",
    "main.py": "print(1)\n",
  };
  const node = await startRememberingNode(new URL(baseURL).origin, { project });
  try {
    await stubMachineBridge(context, node);
    await routeFsToNode(context, node);
    await seedSession(context, {});
    await openSignedIn(page, baseURL);
    // The Explorer tab is selected on load; a click on the selected tab would close the sidebar.
    await page.getByRole("region", { name: "This computer" }).getByRole("button", { name: "This computer", exact: true }).click();
    const prompt = page.getByRole("dialog", { name: "Confirm it's you" });
    await prompt.getByRole("button", { name: "Email me a code" }).click();
    await prompt.getByLabel("Six-digit code").fill("123456");
    await prompt.getByRole("button", { name: "Confirm" }).click();

    const explorer = page.frameLocator('iframe[title="Folders on this computer"]');
    const tsIcon = explorer.getByRole("treeitem", { name: "main.ts", exact: true }).locator("img");
    await expect(tsIcon).toBeVisible({ timeout: 60_000 });
    const src = await tsIcon.getAttribute("src");
    const resolved = new URL(await tsIcon.evaluate((el) => el.src));
    expect(resolved.origin).toBe(NODE_ORIGIN);
    expect(resolved.pathname).toMatch(/^\/editor\/assets\/[\w.-]+\.svg$/);
    expect(await tsIcon.getAttribute("alt")).toBe("");
    await expect.poll(() => tsIcon.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);

    // Distinct kinds draw distinct assets.
    const dockerIcon = explorer.getByRole("treeitem", { name: "Dockerfile", exact: true }).locator("img");
    await expect(dockerIcon).toBeVisible();
    expect(await dockerIcon.getAttribute("src")).not.toBe(src);
    // The asset is really served as an SVG, not the SPA fallback.
    const served = await context.request.get(resolved.href);
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toMatch(/image\/svg\+xml/);

    const python = explorer.getByRole("treeitem", { name: "main.py", exact: true });
    const started = await python.evaluate(() => performance.timeOrigin);
    await page.getByRole("tab", { name: "Settings", exact: true }).first().click();
    await page.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: "Appearance", exact: true }).click();
    const settings = page.locator('[data-settings-anchor="file-icons"]');
    await settings.getByRole("tab", { name: "Emoji", exact: true }).click();
    await expect(python).toContainText("🐍");
    await settings.getByLabel("Extension", { exact: true }).fill(".py");
    await settings.getByLabel("Your emoji").fill("🪐");
    await settings.getByRole("button", { name: "Add icon" }).click();
    await expect(python).toContainText("🪐");
    await settings.getByRole("button", { name: "Remove", exact: true }).click();
    await settings.getByLabel("Icon files").setInputFiles([
      "tests/fixtures/file-icons/manifest.json", "tests/fixtures/file-icons/planet.svg",
    ]);
    await expect(python.locator("img")).toHaveAttribute("src", /^data:image\/svg\+xml;base64,/);
    await expect.poll(() => python.locator("img").evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
    expect(await python.evaluate(() => performance.timeOrigin)).toBe(started);
  } finally {
    node.stop();
  }
});
