// The phone has no rail: the account sheet must still list the Marketplace, the rail's own item.

import assert from "node:assert/strict";
import test from "node:test";

import { phonePanelItems } from "../../src/widgets/phone-shell/model/phonePanels.ts";

test("the phone lists the Marketplace panel with the rail's label", () => {
  const items = phonePanelItems("member");
  assert.deepEqual(items.map((item) => [item.id, item.label, item.action.panel]), [["marketplace", "Marketplace", "marketplace"]]);
});

test("a signed-out role still reaches no panel the rail would hide", () => {
  for (const item of phonePanelItems(null)) assert.equal(item.requiredRole, undefined);
});
