// H8: on a phone, Settings is a list that pushes a section over it. Opening Settings
// with no destination shows the list; any named destination, a nav tap or a search
// hit pushes the section; Back returns to the list. The search query is shared so
// the nav can show only the sections that answer it.

import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import "./support/memory-local-storage.ts";

const { openSettings, useSettingsNav } = await import("@/features/settings/model/settingsNav");
const { sectionsMatching } = await import("@/features/settings/model/sections");

beforeEach(() => useSettingsNav.setState({ section: "profile", anchor: null, showsDetail: false, query: "" }));

test("opening Settings with no destination shows the section list", () => {
  openSettings();
  assert.deepEqual(pick(), { section: "profile", showsDetail: false });
});

test("a named destination pushes its section", () => {
  openSettings("privacy", "privacy");
  assert.deepEqual(pick(), { section: "privacy", showsDetail: true });
});

test("tapping a section pushes it, even the one already selected", () => {
  useSettingsNav.getState().setSection("profile");
  assert.equal(useSettingsNav.getState().showsDetail, true);
  useSettingsNav.getState().showList();
  useSettingsNav.getState().setSection("motion");
  assert.deepEqual(pick(), { section: "motion", showsDetail: true });
});

test("Back returns to the list and keeps the section", () => {
  openSettings("motion");
  useSettingsNav.getState().showList();
  assert.deepEqual(pick(), { section: "motion", showsDetail: false });
});

test("the nav filter keeps sections whose label or anchors answer the query", () => {
  const privacy = sectionsMatching("cookies");
  assert.ok(privacy.has("privacy"), "an anchor keyword finds its section");
  assert.ok(!privacy.has("profile"));
  assert.ok(sectionsMatching("motion").has("motion"), "a section label finds itself");
  assert.equal(sectionsMatching("zzzz-nothing").size, 0);
});

function pick() {
  const { section, showsDetail } = useSettingsNav.getState();
  return { section, showsDetail };
}
