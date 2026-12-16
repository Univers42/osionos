/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   settings-workspace-apps.test.ts                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { appApprovals } from "@/features/marketplace/model/appApprovalsFlag";
import { SERVER_ONLY_SECTIONS, findSection, searchSettings, sectionsMatching } from "@/features/settings/model/sections";
import { createServedCapability } from "@/shared/lib/servedCapability";

// Settings → Apps exists only while the bridge says it lets a workspace decide on apps
// (asap#281): a bridge without OSIONOS_APP_APPROVALS, an older one, or the files edition
// shows no section, no search hit and no anchor.

test("flag off (the default): the Apps section is unreachable", () => {
  appApprovals.set(false);
  assert.equal(appApprovals.isServed(), false);
  assert.equal(findSection("workspace_apps"), undefined);
  assert.ok(!searchSettings("approve app").some((hit) => hit.section.id === "workspace_apps"));
  assert.ok(!sectionsMatching("apps").has("workspace_apps"));
});

test("flag on: the section sits with access, and its two anchors are found", () => {
  appApprovals.set(true);
  try {
    const section = findSection("workspace_apps");
    assert.ok(section);
    assert.equal(section.group, "access");
    assert.deepEqual(section.anchors.map((anchor) => anchor.id), ["app-requests", "share-app"]);
    assert.ok(searchSettings("approve").some((hit) => hit.anchor.id === "app-requests"));
    assert.ok(sectionsMatching("apps").has("workspace_apps"));
  } finally {
    appApprovals.set(false);
  }
});

test("the files edition never shows it: it serves no workspace approval route", () => {
  assert.ok(SERVER_ONLY_SECTIONS.has("workspace_apps"));
});

test("a served capability tells its listeners once per change, and stops when they leave", () => {
  const flag = createServedCapability("appApprovals");
  let told = 0;
  const leave = flag.subscribe(() => { told += 1; });
  flag.set(true);
  flag.set(true);
  flag.set(false);
  leave();
  flag.set(true);
  assert.deepEqual([told, flag.isServed()], [2, true]);
});
