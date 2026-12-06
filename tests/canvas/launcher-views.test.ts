/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-views.test.ts                             :+:      :+:    :+:   */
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
  isFormView, popFrame, pushFrame, shouldPopOnBackspace, viewTitle, withViewCommands, type LauncherView,
} from "../../src/widgets/top-bar/model/launcher/views.ts";

const theme: LauncherView = { kind: "list", title: "Theme" };
const rename: LauncherView = { kind: "rename", pageId: "p1", title: "Roadmap" };

test("a push keeps the query it leaves and announces the view", () => {
  const pushed = pushFrame([], theme, ":");
  assert.deepEqual(pushed.stack, [{ view: theme, parentQuery: ":" }]);
  assert.equal(pushed.announcement, "Theme");
});

test("a pop gives back the query of the view below and names it", () => {
  const one = pushFrame([], theme, ":").stack;
  const two = pushFrame(one, rename, ":Theme dark").stack;
  const back = popFrame(two);
  assert.ok(back);
  assert.equal(back.query, ":Theme dark");
  assert.deepEqual(back.stack, one);
  assert.equal(back.announcement, "Back to Theme");
  const root = popFrame(back.stack);
  assert.ok(root);
  assert.equal(root.query, ":");
  assert.equal(root.announcement, "Back to Search");
});

test("an empty stack has nothing to pop", () => {
  assert.equal(popFrame([]), null);
});

test("every view is titled; only a list view keeps the search input", () => {
  assert.equal(viewTitle(rename), "Rename Roadmap");
  assert.equal(viewTitle({ kind: "create-page" }), "Create page");
  assert.equal(viewTitle({ kind: "quick-capture" }), "Quick capture");
  assert.equal(viewTitle({ kind: "preview", pageId: "p1", title: "Roadmap" }), "Preview of Roadmap");
  assert.equal(isFormView(theme), false);
  assert.equal(isFormView(rename), true);
});

test("Backspace pops only on an empty input with the caret at 0 (LC18)", () => {
  assert.equal(shouldPopOnBackspace({ value: "", selectionStart: 0, selectionEnd: 0 }), true);
  assert.equal(shouldPopOnBackspace({ value: ":", selectionStart: 1, selectionEnd: 1 }), false);
  assert.equal(shouldPopOnBackspace({ value: "ab", selectionStart: 0, selectionEnd: 0 }), false);
  assert.equal(shouldPopOnBackspace({ value: "", selectionStart: null, selectionEnd: null }), false);
});

test("Quick capture opens its view in the bar, and Create page… joins the commands once", () => {
  const capture = { id: "file.capture", label: "Quick capture", group: "File", run: () => undefined };
  const other = { id: "file.new-page", label: "New page", group: "File", run: () => undefined };
  const once = withViewCommands([capture, other]);
  assert.deepEqual(once.map((command) => command.id), ["file.capture", "file.new-page", "launcher.create-page"]);
  assert.deepEqual(once[0].view, { kind: "quick-capture" });
  assert.equal(once[1], other);
  assert.deepEqual(once[2].view, { kind: "create-page" });
  assert.equal(withViewCommands(once).length, 3);
});
