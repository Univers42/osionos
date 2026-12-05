/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   open-to-side.test.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { test } from "node:test";

import { openPageToSide } from "../../src/widgets/workspace-grid/model/pageToTab.ts";
import type { WorkspaceTab } from "../../src/widgets/workspace-grid/model/layoutTree.ts";

test("openPageToSide splits the active pane to the right with the page's tab", () => {
  const calls: Array<[string, string, WorkspaceTab, string]> = [];
  const layout = {
    activePaneId: "pane-1",
    splitWith: (paneId: string, direction: "row" | "column", tab: WorkspaceTab, side: "before" | "after") => {
      calls.push([paneId, direction, tab, side]);
    },
  };
  openPageToSide(layout, { _id: "p1", workspaceId: "w1", title: "Notes", icon: null, surface: "page", databaseId: null });
  assert.equal(calls.length, 1);
  const [paneId, direction, tab, side] = calls[0];
  assert.deepEqual([paneId, direction, side], ["pane-1", "row", "after"]);
  assert.equal(tab.pageId, "p1");
  assert.equal(tab.kind, "page");
});
