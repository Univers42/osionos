import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { PropertyRowRefusal } from "../../src/shared/notion-database-sys/src/components/PropertyRowRefusal.tsx";
import { createDatabaseStore } from "../../src/shared/notion-database-sys/src/store/useDatabaseStore.ts";

Object.assign(globalThis, {
  location: { hash: "", search: "" },
  history: { replaceState: (): void => undefined },
});

function setupStore() {
  const store = createDatabaseStore();
  store.setState({
    databases: {
      db1: {
        id: "db1",
        name: "Tasks",
        icon: "",
        properties: {
          title: { id: "title", name: "Title", type: "title" },
          count: { id: "count", name: "Count", type: "number" },
        },
        titlePropertyId: "title",
        readOnly: false,
      },
    },
    views: {},
    pages: {
      p1: {
        id: "p1",
        databaseId: "db1",
        properties: { title: "Task", count: 10 },
        createdAt: "",
        updatedAt: "",
      },
    },
    activeDbmsSource: "adapter",
  } as never);
  return store;
}

function renderRefusal(reason: string | null): string {
  return renderToStaticMarkup(React.createElement(PropertyRowRefusal, { reason }));
}

test("the page panel shows a refusal reason, clears it after an accepted write, and starts empty", () => {
  const store = setupStore();
  let refusalReason: string | null = null;
  assert.doesNotMatch(renderRefusal(refusalReason), /Not saved:|role="alert"/);

  const rejectedReason = store.getState().updatePageProperty("p1", "count", "not-a-number");
  refusalReason = rejectedReason;
  assert.equal(typeof refusalReason, "string");
  // The reason quotes the typed value; static markup escapes the quotes.
  assert.ok(renderRefusal(refusalReason).replaceAll("&quot;", '"').includes(`Not saved: ${refusalReason}`));
  assert.match(renderRefusal(refusalReason), /role="alert"/);

  const acceptedReason = store.getState().updatePageProperty("p1", "count", "42");
  assert.equal(acceptedReason, null);
  refusalReason = acceptedReason;
  assert.doesNotMatch(renderRefusal(refusalReason), /Not saved:|role="alert"/);
});
