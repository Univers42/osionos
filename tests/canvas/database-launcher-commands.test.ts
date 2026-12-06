// groot ADR 0087 B1: the launcher offers "New database" in each layout, and "New database in
// <page>" only while a page is open, created under that page.

import assert from "node:assert/strict";
import test from "node:test";

const { databaseCommands } = await import("../../src/widgets/top-bar/model/launcher/databaseCommands.ts");

function harness(current: { id: string; workspaceId: string; title: string } | null) {
  const calls: unknown[] = [];
  const commands = databaseCommands({ currentPage: () => current, create: (options) => void calls.push(options) });
  return { commands, calls };
}

test("New database comes in every layout, at the workspace root", () => {
  const { commands, calls } = harness(null);
  assert.deepEqual(commands.map((c) => c.label), [
    "New database", "New database: Board", "New database: Calendar", "New database: Gallery",
  ]);
  for (const command of commands) command.run();
  assert.deepEqual(calls, [{ template: "table" }, { template: "board" }, { template: "calendar" }, { template: "gallery" }]);
  assert.ok(commands.every((c) => c.keywords?.includes("database")));
});

test("with a page open, New database in <page> creates under it", () => {
  const { commands, calls } = harness({ id: "p1", workspaceId: "w1", title: "Roadmap" });
  const inPage = commands.find((c) => c.label === "New database in Roadmap");
  assert.ok(inPage);
  inPage.run();
  assert.deepEqual(calls, [{ template: "table", parent: { id: "p1", workspaceId: "w1" } }]);
});

test("an untitled page still names where the database goes", () => {
  const { commands } = harness({ id: "p1", workspaceId: "w1", title: "  " });
  assert.ok(commands.some((c) => c.label === "New database in Untitled"));
});
