// On a phone the dock shows one surface at a time (ContactDock hides the chat strip
// while the panel is open), so opening a chat or the AI must close the panel, or the
// opened surface is invisible (mobileLayout.spec.mjs:134).

import assert from "node:assert/strict";
import test from "node:test";

const scope = globalThis as unknown as { window?: unknown };
let phone = false;
scope.window = { matchMedia: () => ({ matches: phone }) };

const { useDockStore } = await import("@/widgets/contact-dock/model/useDockStore");
const tab = { channelId: "c1", workspaceId: "w1", title: "Ada" };

test("opening a chat on a phone closes the panel; on a desktop it keeps it open", () => {
  phone = true;
  useDockStore.setState({ collapsed: false, openTabs: [] });
  useDockStore.getState().openTab(tab);
  assert.equal(useDockStore.getState().collapsed, true);

  phone = false;
  useDockStore.setState({ collapsed: true, openTabs: [] });
  useDockStore.getState().openTab(tab);
  assert.equal(useDockStore.getState().collapsed, false);
});

test("opening the AI on a phone closes the panel; closing it reopens the panel", () => {
  phone = true;
  useDockStore.setState({ collapsed: false, aiOpen: false });
  useDockStore.getState().toggleAi();
  assert.equal(useDockStore.getState().collapsed, true);
  useDockStore.getState().toggleAi();
  assert.equal(useDockStore.getState().collapsed, false);
});
