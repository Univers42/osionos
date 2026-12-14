/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   record-workspace.test.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 15:10:57 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 15:10:57 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { test } from "node:test";
import { selectReadableRecordWorkspace } from "../../src/widgets/database-view/model/recordWorkspace.ts";

test("selects active page workspace when it is readable", () => {
  assert.equal(
    selectReadableRecordWorkspace("ws-page", "ws-active", ["ws-page", "ws-active"]),
    "ws-page",
  );
});

test("falls back to active workspace when active page workspace is not readable", () => {
  assert.equal(
    selectReadableRecordWorkspace("ws-folder", "ws-active", ["ws-active"]),
    "ws-active",
  );
});

test("keeps active page workspace when neither candidate is readable", () => {
  assert.equal(
    selectReadableRecordWorkspace("ws-folder", "ws-active", ["ws-other"]),
    "ws-folder",
  );
});

test("keeps legacy fallback order when no access context exists", () => {
  assert.equal(
    selectReadableRecordWorkspace("ws-folder", "ws-active", undefined),
    "ws-folder",
  );
  assert.equal(
    selectReadableRecordWorkspace(undefined, "ws-active", null),
    "ws-active",
  );
});
