/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-actions.test.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  actionsOf, filterActions, pageActions, withPageActions, type LauncherAction, type PageActionDeps,
} from "../../src/widgets/top-bar/model/launcher/actions.ts";
import type { PaletteResult } from "../../src/widgets/top-bar/model/search.ts";

function recorder(options: { favourite?: boolean; favourites?: boolean; copy?: "ok" | "refused"; known?: string[] } = {}) {
  const calls: string[] = [];
  const deps: PageActionDeps = {
    isLoaded: (id) => (options.known ?? ["p1"]).includes(id),
    openInSplit: (id) => calls.push(`split:${id}`),
    copyLink: (id) => {
      calls.push(`copy:${id}`);
      return options.copy === "refused" ? Promise.reject(new Error("denied")) : Promise.resolve();
    },
    canFavourite: () => options.favourites ?? true,
    isFavourite: () => options.favourite ?? false,
    toggleFavourite: (id) => calls.push(`favourite:${id}`),
    notify: (toast) => calls.push(`toast:${toast.kind}:${toast.title}`),
  };
  return { calls, deps };
}

const pageRow = (id: string, calls: string[] = []): PaletteResult => ({
  id, title: "Roadmap", kind: "page", run: () => calls.push(`open:${id}`),
});
const titles = (actions: readonly LauncherAction[]) => actions.map((action) => action.title);
const runOf = (action: LauncherAction | undefined) => {
  assert.ok(action && "run" in action, "expected a runnable action");
  return action.run;
};
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test("a page offers Open, Open in split, Copy link, Rename, Preview and Add to favourites — no Delete", () => {
  const { deps } = recorder();
  assert.deepEqual(titles(pageActions(pageRow("p1"), deps)), ["Open", "Open in split", "Copy link", "Rename", "Preview", "Add to favourites"]);
});

test("a favourite page offers Remove from favourites", () => {
  const { deps } = recorder({ favourite: true });
  assert.equal(pageActions(pageRow("p1"), deps).at(-1)?.title, "Remove from favourites");
});

test("with favourites switched off the page offers no favourite action", () => {
  const { deps } = recorder({ favourites: false });
  assert.deepEqual(titles(pageActions(pageRow("p1"), deps)), ["Open", "Open in split", "Copy link", "Rename", "Preview"]);
});

test("the first action is the row's own run, so Enter keeps opening the page", () => {
  const { calls, deps } = recorder();
  runOf(pageActions(pageRow("p1", calls), deps)[0])();
  assert.deepEqual(calls, ["open:p1"]);
});

test("split and favourite reach their dependencies with the page id", () => {
  const { calls, deps } = recorder();
  const actions = pageActions(pageRow("p1"), deps);
  runOf(actions[1])();
  runOf(actions[5])();
  assert.deepEqual(calls, ["split:p1", "favourite:p1"]);
});

test("Rename and Preview push a view on the page instead of running at once (L4)", () => {
  const { deps } = recorder();
  const [rename, preview] = pageActions(pageRow("p1"), deps).slice(3, 5);
  assert.ok("view" in rename && "view" in preview);
  assert.deepEqual(rename.view, { kind: "rename", pageId: "p1", title: "Roadmap" });
  assert.deepEqual(preview.view, { kind: "preview", pageId: "p1", title: "Roadmap" });
});

test("Copy link confirms with a toast", async () => {
  const { calls, deps } = recorder();
  runOf(pageActions(pageRow("p1"), deps)[2])();
  await settle();
  assert.deepEqual(calls, ["copy:p1", "toast:success:Link copied"]);
});

test("a refused clipboard write shows an error toast instead of failing silently", async () => {
  const { calls, deps } = recorder({ copy: "refused" });
  runOf(pageActions(pageRow("p1"), deps)[2])();
  await settle();
  assert.deepEqual(calls, ["copy:p1", "toast:error:Could not copy the link. Allow clipboard access and try again."]);
});

test("withPageActions gives page rows actions and leaves other rows alone", () => {
  const { deps } = recorder();
  const command: PaletteResult = { id: "c1", title: "Toggle theme", kind: "command", run: () => undefined };
  const [page, other] = withPageActions([pageRow("p1"), command], deps);
  assert.equal(page.actions?.length, 6);
  assert.equal(other.actions, undefined);
  assert.equal(other, command);
});

test("a page the store has not loaded keeps only its primary action: split and rename would do nothing", () => {
  const { deps } = recorder({ known: [] });
  const row = pageRow("remote-only");
  const [unloaded] = withPageActions([row], deps);
  assert.equal(unloaded, row);
  assert.deepEqual(titles(actionsOf(unloaded, "Open")), ["Open"]);
});

test("actionsOf falls back to the primary action, and a refine row has none", () => {
  const calls: string[] = [];
  const command: PaletteResult = { id: "c1", title: "Toggle theme", kind: "command", run: () => calls.push("c1") };
  const actions = actionsOf(command, "Run");
  assert.deepEqual(titles(actions), ["Run"]);
  runOf(actions[0])();
  assert.deepEqual(calls, ["c1"]);
  assert.deepEqual(actionsOf({ ...command, refine: "/" }, "Choose"), []);
  assert.deepEqual(actionsOf({ ...command, view: { kind: "create-page" } }, "Choose"), []);
});

test("filterActions matches a trimmed, case-insensitive substring", () => {
  const { deps } = recorder();
  const actions = pageActions(pageRow("p1"), deps);
  assert.deepEqual(titles(filterActions(actions, "  LINK ")), ["Copy link"]);
  assert.deepEqual(titles(filterActions(actions, "open")), ["Open", "Open in split"]);
  assert.equal(filterActions(actions, "").length, 6);
  assert.deepEqual(filterActions(actions, "delete"), []);
});
