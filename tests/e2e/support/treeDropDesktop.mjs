// ************************************************************************** //
//                                                                            //
//                                                        :::      ::::::::   //
//   treeDropDesktop.mjs                                  :+:      :+:    :+:   //
//                                                    +:+ +:+         +:+     //
//   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        //
//                                                +#+#+#+#+#+   +#+           //
//   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             //
//   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       //
//                                                                            //
// ************************************************************************** //

import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { explorerRow } from "../../browser/core/app.mjs";
import { stubBridge } from "./bridgeStub.mjs";
import { WS } from "./buttonProgramSeed.mjs";

const files = {
  "hello.ts": Buffer.from("const placed = 42;"),
  "large.txt": Buffer.alloc(64 * 1024 + 1, 65),
  "pixel.png": Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aPRsAAAAASUVORK5CYII=", "base64"),
};

function fsReply({ op, rel, offset, length }) {
  if (op === "hello") return { session: "test" };
  if (op === "roots") return { roots: [{ id: "local", label: "Project" }] };
  if (op === "list") return { entries: [{ name: "folder", kind: "dir" }, ...Object.keys(files).map((name) => ({ name, kind: "file" }))] };
  if (op === "read") return { size: files[rel].length, data: files[rel].subarray(offset, offset + length).toString("base64") };
  return { watch: 1 };
}

// Chromium in Playwright has no app: handler. Map the two sites onto the same loopback host.
// This checks the pipeline. Cross-process delivery needs the real-pointer Electron probe.
async function desktop(page, baseURL, deadDropFrame) {
  const origin = new URL(baseURL).origin;
  // Avoid a Vite dependency re-optimization and full page reload mid-drag for the unused Monaco services.
  await page.route("**/editor-client/fileLanguages.ts*", (route) => route.fulfill({ contentType: "text/javascript", body: "export {}" }));
  const rewrite = (path, edit) => page.route(path, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: edit(await response.text()) });
  });
  await rewrite("**/shared/api/client.ts*", (js) => js.replace(/IS_LOCAL_FILES_EDITION = [^;]+;/, "IS_LOCAL_FILES_EDITION = true;"));
  await rewrite("**/machines/model/desktopFilesFrame.ts*", (js) => js.replaceAll("app://files", origin));
  await rewrite("**/editor-client/desktopSession.ts*", (js) => js.replaceAll("app://osionos", origin)
    .replace(/where\.protocol === ["']app:["'] && where\.host === ["']files["']/, "where.origin === " + JSON.stringify(origin)));
  await page.route(origin + "/index.html", async (route) => {
    const response = await route.fetch({ url: origin + "/src/editor-client/index.html" });
    await route.fulfill({ response, body: (await response.text()).replace("./main.tsx", "/src/editor-client/main.tsx") });
  });
  for (const [file, contentType] of [["drop.html", "text/html"], ["drop.js", "text/javascript"]]) {
    const source = readFileSync("src/editor-client/public/" + file, "utf8");
    const body = deadDropFrame && file === "drop.js" ? "" : source.replaceAll("app://osionos", origin);
    await page.route(origin + "/" + file, (route) => route.fulfill({ contentType, body }));
  }
  await page.route(origin + "/api/fs", (route) => {
    const request = route.request().postDataJSON();
    if (request.op === "events") return;
    return route.fulfill({ json: { ok: true, ...fsReply(request) } });
  });
}

/** Opens the seeded page beside the This computer tree. `deadDropFrame`: the drop frame's script never runs. */
export async function boot(page, baseURL, { deadDropFrame = false } = {}) {
  await desktop(page, baseURL, deadDropFrame);
  await stubBridge(page, () => undefined);
  await page.addInitScript((ws) => {
    if (globalThis.parent !== globalThis) return;
    globalThis.osionosDesktop = { localFolders: true };
    const base = { workspaceId: ws, ownerId: "mock-user-0", visibility: "private", collaborators: [], parentPageId: null, databaseId: null, archivedAt: null };
    const content = ["First", "Second"].map((id) => ({ id, type: "paragraph", content: id }));
    globalThis.localStorage.setItem("osio:pages:" + ws, JSON.stringify([
      { ...base, _id: "drag-host", title: "Drag host", content },
      { ...base, _id: "locked-host", title: "Locked host", content },
      { ...base, _id: "empty-host", title: "Empty host", content: [] },
      { ...base, _id: "empty-locked", title: "Empty locked", content: [] },
    ]));
    globalThis.localStorage.setItem("osionos:page-configurations", JSON.stringify({ state: { configs: { "mock-user-0:locked-host": { locked: true }, "mock-user-0:empty-locked": { locked: true } } }, version: 0 }));
    globalThis.localStorage.setItem("pg:recents", "[]");
  }, WS);
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await explorerRow(page, "Drag host").click();
  await page.getByRole("region", { name: "This computer" }).getByRole("button", { name: "This computer", exact: true }).click();
}

export const overlay = (page) => page.locator('iframe[src$="/drop.html"]');
export const articles = (page) => page.locator("[data-tab-visible] article[data-draggable-block-id]");
export const indicator = (page) => page.getByTestId("block-drop-indicator");
export const idle = (page) => expect(overlay(page)).toHaveCSS("pointer-events", "none");

export async function drag(page, name, target, active = true, lines = active ? 1 : 0) {
  const row = page.frameLocator('iframe[title="Folders on this computer"]').getByRole("treeitem", { name, exact: true });
  await expect(row).toBeVisible({ timeout: 45_000 });
  const from = await row.boundingBox();
  const to = await target.boundingBox();
  await page.mouse.move(from.x + 45, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 65, from.y + from.height / 2, { steps: 4 });
  await expect(overlay(page)).toHaveCSS("pointer-events", active ? "auto" : "none");
  await page.mouse.move(to.x + to.width / 2, to.y + 2, { steps: 16 });
  await expect(indicator(page)).toHaveCount(lines);
}

export async function release(page) {
  await page.mouse.up();
  await idle(page);
  await expect(indicator(page)).toHaveCount(0);
}
