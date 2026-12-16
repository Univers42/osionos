// Ruling apps-os AO98: an app widget block's content has one exact shape, and AO104: a client
// that does not know the shape draws it as plain text and loads nothing.
import assert from "node:assert/strict";
import test from "node:test";

import { APP_WIDGET_SCHEME, appWidgetRef, parseAppWidgetRef } from "../../src/shared/lib/embed/appWidgetRef.ts";
import { chooseEmbedView } from "../../src/shared/ui/embed/model/chooseEmbedView.ts";

const ID = "c8dd2e5b-5db6-42f1-b659-3d3a6a04b6d3";

test("a reference names one app by its id, or waits for a pick", () => {
  assert.deepEqual(parseAppWidgetRef(appWidgetRef(ID)), { appId: ID });
  assert.deepEqual(parseAppWidgetRef(appWidgetRef()), { appId: null });
  assert.equal(appWidgetRef(ID), `osionos-app:${ID}`);
});

test("nothing but the exact shape is a reference (AO98)", () => {
  const hostile = [
    "", " ", ID, `osionos-app:${ID} `, ` osionos-app:${ID}`, `osionos-app:${ID.toUpperCase()}`, `OSIONOS-APP:${ID}`,
    `osionos-app://${ID}`, `osionos-app:${ID}/x`, `osionos-app:${ID}?u=https://evil.example`, `osionos-app:${ID}#x`,
    `osionos-app:${ID},${ID}`, `osionos-app:${ID}\n`, `osionos-app:\n`, "osionos-app:https://evil.example", "osionos-app:javascript:alert(1)",
    "osionos-app:../../etc", "osionos-app:" + "a".repeat(36), "osionos-app:c8dd2e5b5db642f1b6593d3a6a04b6d3", "osionos-app:abc", "osionos-app:" + "a".repeat(64),
    `https://example.com/#osionos-app:${ID}`, `x${APP_WIDGET_SCHEME}${ID}`,
  ];
  for (const content of hostile) assert.equal(parseAppWidgetRef(content), null, JSON.stringify(content));
  for (const content of [null, undefined, 3, {}, [appWidgetRef(ID)]]) assert.equal(parseAppWidgetRef(content), null);
});

test("a client that predates the block draws a reference as plain text and frames nothing (AO104)", () => {
  // Even with a snapshot an author forged to look like a frameable page with pictures.
  const forged = { url: "https://evil.example/", kind: "rich", provider: null, title: "t", description: "", siteName: "", image: "https://evil.example/i.png", favicon: "https://evil.example/f.ico", player: null, media: null, frameable: true, resolvedAt: "2026-12-16T00:00:00.000Z" };
  for (const url of [appWidgetRef(ID), appWidgetRef()]) {
    for (const snapshot of [null, forged]) {
      const view = chooseEmbedView({ url, snapshot: snapshot as never, forbiddenOrigins: [], host: { framesForeignPages: true, holdsPrivateUrls: false } });
      assert.equal(view.kind, "text", `${url} drew ${JSON.stringify(view)}`);
    }
  }
});
