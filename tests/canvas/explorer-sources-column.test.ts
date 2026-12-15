// The stack keeps one parent whether or not machines are served (release tour, run 49495341731):
// when the first machines poll flipped `served`, the stack moved from the root into a wrapper, React
// remounted it, and this computer's files frame was torn down mid-load (net::ERR_ABORTED on
// app://files/index.html). The same element type at the same child index is what keeps it mounted.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";
import React from "react";

import { ExplorerColumn } from "@/widgets/activity-rail/ui/panels/ExplorerSources";

const stack = React.createElement("section", { id: "stack" });

function column(machinesServed: boolean) {
  const element = ExplorerColumn({ machinesServed, children: stack }) as React.ReactElement<{ children: React.ReactNode[] }>;
  return { type: element.type, first: React.Children.toArray(element.props.children)[0] as React.ReactElement };
}

test("the stack sits at the same place in the same wrapper before and after machines are served", () => {
  const before = column(false);
  const after = column(true);
  assert.equal(before.type, "div");
  assert.equal(after.type, before.type);
  assert.equal(before.first.type, "section");
  assert.equal(after.first.type, "section");
});
