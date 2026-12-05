/* ************************************************************************** */
/*  rail-primary-split.test.ts — a short rail, every destination still there  */
/* ************************************************************************** */

// Home, Account and Settings are drawn by the rail itself, outside RAIL_GROUPS, so
// five primary model items keep the rail at eight visible destinations.

import assert from "node:assert/strict";
import test from "node:test";

import { RAIL_GROUPS, isRailItemActive, splitRailGroups } from "../../src/widgets/activity-rail/model/railItems.ts";

const RAIL_OWN_DESTINATIONS = 3;
const MAX_VISIBLE = 8;

// Every model id on the rail before the primary/More split (2026-12-05), Templates included
// because the flag-off build simply omits it.
const IDS_BEFORE_SPLIT = [
  "files", "search", "database", "templates", "tasks", "public", "library", "trash", "admin",
  "scm", "run", "problems", "issues", "console",
  "conversations", "assistant", "notifications",
  "marketplace", "mail", "calendar", "whiteboard",
];

const ids = (groups: ReturnType<typeof splitRailGroups>["primary"]) => groups.flatMap((group) => group.items.map((item) => item.id));

test("the rail shows at most eight destinations by default", () => {
  const { primary } = splitRailGroups(RAIL_GROUPS, "admin");
  assert.ok(ids(primary).length + RAIL_OWN_DESTINATIONS <= MAX_VISIBLE, ids(primary).join(","));
});

test("the primary set is the workspace core, in rail order", () => {
  assert.deepEqual(ids(splitRailGroups(RAIL_GROUPS).primary), ["files", "search", "database", "conversations", "assistant"]);
});

test("no destination is lost: every pre-split id is in primary or more, exactly once", () => {
  // Open every availability gate: Mail, Calendar, Console and Whiteboard hide on a stock
  // build by design, which is not what this test is about.
  const openGates = RAIL_GROUPS.map((group) => ({ ...group, items: group.items.map((item) => ({ ...item, isAvailable: undefined })) }));
  const { primary, more } = splitRailGroups(openGates, "admin");
  const shown = [...ids(primary), ...ids(more)];
  assert.equal(new Set(shown).size, shown.length);
  const templatesOn = RAIL_GROUPS.some((group) => group.items.some((item) => item.id === "templates"));
  const expected = IDS_BEFORE_SPLIT.filter((id) => id !== "templates" || templatesOn);
  assert.deepEqual([...shown].sort(), [...expected].sort());
});

test("the more groups keep the rail's group order and drop empty groups", () => {
  const { more } = splitRailGroups(RAIL_GROUPS, "admin");
  const order = RAIL_GROUPS.map((group) => group.id);
  const moreOrder = more.map((group) => group.id);
  assert.deepEqual(moreOrder, order.filter((id) => moreOrder.includes(id)));
  for (const group of more) assert.ok(group.items.length > 0, group.id);
});

test("a role-gated item stays out of both lists for a user without the role", () => {
  const { primary, more } = splitRailGroups(RAIL_GROUPS, null);
  assert.ok(![...ids(primary), ...ids(more)].includes("admin"));
  assert.ok(ids(splitRailGroups(RAIL_GROUPS, "admin").more).includes("admin"));
});

test("an item moved to more still resolves as active exactly as before", () => {
  const { more } = splitRailGroups(RAIL_GROUPS);
  const tasks = more.flatMap((group) => group.items).find((item) => item.id === "tasks");
  assert.ok(tasks);
  assert.equal(isRailItemActive(tasks, { activePanel: "tasks", panelShown: true, activePageId: undefined }), true);
  assert.equal(isRailItemActive(tasks, { activePanel: "tasks", panelShown: false, activePageId: undefined }), false);
});
