// The Apps desktop as a database of the kit (ruling apps-os S8): the model alone decides the
// schema, the views and the rows, and none of them can carry a request or change a click.
import assert from "node:assert/strict";
import test from "node:test";

import type { PageEntry } from "../../src/entities/page/model/types.ts";
import { parseLiveDatabaseId } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import type { SystemApp } from "../../src/features/marketplace/model/systemApps.ts";
import { APPS_DB_ID, APPS_VIEW, APP_PLACES, APP_PROP, appOption, appsSchema, appsState, appsViews, programRowId, rowProgramId } from "../../src/widgets/apps-desktop/model/appsDatabaseModel.ts";

const app = (id: string, title: string, properties: Record<string, unknown>, extra: Partial<PageEntry> = {}): PageEntry =>
  ({ _id: id, title, properties: Object.entries(properties).map(([key, value]) => ({ key, label: key, type: "text", value })), ...extra }) as unknown as PageEntry;
const custom = (id: string, title: string, launchUrl: string, more: Record<string, unknown> = {}, extra: Partial<PageEntry> = {}) =>
  app(id, title, { custom: true, launchKind: "external", launchUrl, localOnly: true, ...more }, extra);

test("the schema is read-only, locked by the host, and made of text, choices and a title only (AO121, AO124)", () => {
  const schema = appsSchema();
  assert.deepEqual([schema.readOnly, schema.locked, schema.locksManagedByHost], [true, true, true]);
  assert.deepEqual([...new Set(Object.values(schema.properties).map((property) => property.type))].sort(), ["select", "text", "title"]);
  assert.equal(schema.titlePropertyId, APP_PROP.name);
  assert.equal("automations" in schema, false);
});

test("the views are cards, with nothing that changes what a click does and no rule (AO124, AO125)", () => {
  const views = Object.values(appsViews());
  assert.deepEqual(views.map((view) => [view.id, view.type]), [[APPS_VIEW.cards, "gallery"], [APPS_VIEW.byNetwork, "gallery"]]);
  for (const view of views) {
    assert.equal(view.databaseId, APPS_DB_ID);
    // The database's own lock covers its views (lockGuards.isViewLocked); a view holds no rule of its own.
    assert.deepEqual(Object.keys(view.settings).filter((key) => ["cardClick", "openPagesIn", "galleryLayout", "automations"].includes(key)), [], view.id);
    assert.notEqual(view.settings.cardPreview, "page_content", view.id);
    assert.equal("automations" in view, false, view.id);
    for (const id of [...view.visibleProperties, view.grouping?.propertyId].filter(Boolean)) assert.ok(id! in appsSchema().properties, `${view.id}: ${id}`);
  }
});

test("the database is nobody's source and no live mount (AO126)", () => {
  assert.equal(parseLiveDatabaseId(APPS_DB_ID), null);
  assert.equal(APPS_DB_ID.startsWith("baas:"), false);
  assert.deepEqual([...APP_PLACES], ["Private", "Workspace", "On this computer", "Installed", "Public"]);
});

// AO130 kept programs out until the desktop could start one by an id it listed (S7, AO109-AO120).
test("a program of this computer is a row that holds its name and no path, and can never be taken for an app", () => {
  const program = (id: string, name: string, more: Partial<SystemApp> = {}): SystemApp => ({ id, name, kind: "desktop", source: "system", hidden: false, missing: false, removable: false, ...more });
  const sameId = custom("org.gnome.Calculator", "A web app named like a program", "https://100.64.0.5/");
  const state = appsState([{ shelf: "private", apps: [sameId] }], {}, [program("org.gnome.Calculator", "Calculator"), program("/opt/tool/run", "Tool", { kind: "program", source: "added", missing: true, removable: true })]);
  assert.deepEqual(Object.keys(state.pages), ["org.gnome.Calculator", "program:org.gnome.Calculator", "program:/opt/tool/run"]);
  const calculator = state.pages[programRowId("org.gnome.Calculator")];
  assert.deepEqual(calculator.properties, {
    [APP_PROP.name]: "Calculator", [APP_PROP.where]: appOption("where", "On this computer"), [APP_PROP.host]: "",
    [APP_PROP.network]: appOption("network", "This computer"), [APP_PROP.health]: "", [APP_PROP.company]: "",
  });
  assert.equal(calculator.icon, "C");
  assert.equal(state.pages[programRowId("/opt/tool/run")].properties[APP_PROP.host], "No longer on this computer");
  assert.deepEqual([rowProgramId("program:/opt/tool/run"), rowProgramId("org.gnome.Calculator"), rowProgramId("")], ["/opt/tool/run", null, null]);
  assert.equal(state.views[APPS_VIEW.cards].grouping?.hiddenGroups?.includes(appOption("where", "On this computer")), false);
  assert.equal(JSON.stringify(appsState([], {}).pages), "{}", "no program list, no program row");
});

test("a row says what the desktop knows about the app and holds nothing to load or to open (AO124, AO128)", () => {
  const nas = custom("nas", "NAS", "https://192.168.1.20:8443/ui", { surfaces: { window: true, widget: { path: "/tile", w: 2, h: 2 } }, company: "Home" }, { icon: "https://192.168.1.20/favicon.ico", updatedAt: "2026-12-16T10:00:00.000Z" });
  const local = custom("local", "dev server", "https://100.64.0.5/", {}, { icon: "🧪" });
  // Outside the edition that keeps apps on its own device, an address on this computer does not open: no address, no network.
  const loop = custom("loop", "Loop", "http://127.0.0.1:4877/");
  const site = custom("site", "Docs", "https://docs.example.com/start");
  const notes = app("notes", "Notes", { published: true, identifier: "notes", launchKind: "embed", company: "ASAP" }, { cover: "https://cdn.example/cover.png" } as Partial<PageEntry>);
  const state = appsState(
    [{ shelf: "private", apps: [nas, local, site, loop] }, { shelf: "workspace", apps: [site] }, { shelf: "installed", apps: [notes] }],
    { nas: { primary: "down" }, local: { primary: "up", second: "down" } },
  );
  assert.deepEqual(Object.keys(state.pages), ["nas", "local", "site", "loop", "notes"]);
  const row = (id: string) => state.pages[id].properties;
  assert.deepEqual(row("nas"), {
    [APP_PROP.name]: "NAS", [APP_PROP.where]: appOption("where", "Private"), [APP_PROP.host]: "192.168.1.20:8443",
    [APP_PROP.network]: appOption("network", "Your network"), [APP_PROP.health]: appOption("health", "Not answering from this device"),
    [APP_PROP.company]: "Home",
  });
  assert.equal(row("local")[APP_PROP.network], appOption("network", "Your tailnet"));
  assert.deepEqual([row("loop")[APP_PROP.host], row("loop")[APP_PROP.network]], ["", ""]);
  assert.equal(row("local")[APP_PROP.health], appOption("health", "Answering"));
  assert.equal(row("site")[APP_PROP.network], appOption("network", "A named address"));
  assert.equal(row("site")[APP_PROP.where], appOption("where", "Private"), "the first shelf an app is on keeps it");
  assert.equal(row("site")[APP_PROP.health], appOption("health", "Not checked"));
  assert.deepEqual([row("notes")[APP_PROP.host], row("notes")[APP_PROP.network], row("notes")[APP_PROP.company]], ["", "", "ASAP"]);

  // A shelf or a network with no app on it draws no header.
  assert.deepEqual(state.views[APPS_VIEW.cards].grouping?.hiddenGroups, [appOption("where", "Workspace"), appOption("where", "On this computer"), appOption("where", "Public")]);
  assert.deepEqual(state.views[APPS_VIEW.byNetwork].grouping?.hiddenGroups, [appOption("network", "This computer"), appOption("network", "The internet")]);

  // A card's face is the app's emoji or its first letter: never something a card would fetch.
  assert.deepEqual(Object.values(state.pages).map((page) => page.icon), ["N", "🧪", "D", "L", "N"]);
  for (const page of Object.values(state.pages)) {
    assert.equal(page.cover, undefined, page.id);
    assert.deepEqual(page.content, []);
    assert.doesNotMatch(JSON.stringify(page), /https?:\/\//, page.id);
  }
  // Every choice a row names is one the schema offers.
  const offered = (id: string) => new Set(appsSchema().properties[id].options?.map((option) => option.id));
  for (const page of Object.values(state.pages)) {
    for (const id of [APP_PROP.where, APP_PROP.network, APP_PROP.health]) {
      const value = page.properties[id] as string;
      assert.ok(value === "" || offered(id).has(value), `${page.id} ${id} ${value}`);
    }
  }
});
