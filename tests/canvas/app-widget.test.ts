/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   app-widget.test.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import type { PageEntry } from "../../src/entities/page/index.ts";
import { clusterApps, widgetRows } from "../../src/features/marketplace/model/appClusters.ts";
import { readAppMeta } from "../../src/features/marketplace/model/appMeta.ts";
import { APP_WIDGET_LIMITS, framesWidgetsHere, surfacesProperty, widgetDraft, widgetFromDraft, widgetPlan, type WidgetHost } from "../../src/features/marketplace/model/appWidget.ts";

// An app's widget on the client (asap#282; ruling apps-os AO58, AO59, AO62): when it is framed,
// from which of the app's addresses, and what the editor stores for it.

const prop = (key: string, value: unknown) => ({ key, label: key, type: "text", value });
const WIDGET = { window: true, widget: { path: "/tile", w: 3, h: 2 } };
const custom = (id: string, launchUrl: string, extra: Record<string, unknown> = { surfaces: WIDGET }) =>
  ({ _id: id, title: id, properties: Object.entries({ custom: true, launchKind: "external", launchUrl, ...extra }).map(([key, value]) => prop(key, value)) }) as unknown as PageEntry;
const WEB: WidgetHost = { ownHosts: ["app.osionos.example", "api.osionos.example"], framesWidgets: true };
const plan = (app: PageEntry, host = WEB) => widgetPlan(readAppMeta(app), host);

test("a public https widget on another site is framed at its path, with its host and size", () => {
  assert.deepEqual(plan(custom("a", "https://tool.example:8443/app?x=1")), { kind: "frame", src: "https://tool.example:8443/tile", displayHost: "tool.example:8443", w: 3, h: 2 });
});

test("http, a private address and our own site are held, each for its reason", () => {
  const held = (url: string) => { const drawn = plan(custom("a", url)); return drawn?.kind === "hold" ? drawn.why : drawn?.kind; };
  assert.equal(held("http://tool.example/"), "insecure");
  assert.equal(held("https://192.168.1.20:8123/"), "private");
  assert.equal(held("https://100.64.1.2/"), "private");
  assert.equal(held("https://evil.osionos.example/"), "own-site");
  assert.equal(held("https://API.osionos.example/"), "own-site");
});

test("where widgets are not framed at all, every one is held and none is asked for", () => {
  const drawn = plan(custom("a", "https://tool.example/"), { ...WEB, framesWidgets: false });
  assert.deepEqual(drawn, { kind: "hold", why: "unframed", displayHost: "tool.example", w: 3, h: 2 });
});

test("a browser frames widgets; the desktop app only when it says its session filters them", () => {
  assert.equal(framesWidgetsHere({}), true);
  assert.equal(framesWidgetsHere({ osionosDesktop: {} }), false);
  assert.equal(framesWidgetsHere({ osionosDesktop: { widgetFrames: "yes" } }), false);
  assert.equal(framesWidgetsHere({ osionosDesktop: { widgetFrames: true } }), true);
});

test("the first address that may be framed is the one used; with none, the first address gives the reason", () => {
  const endpoints = [{ url: "http://192.168.1.20:8123/" }, { url: "https://tool.example/" }];
  const drawn = plan(custom("a", "http://192.168.1.20:8123/", { surfaces: WIDGET, endpoints }));
  assert.equal(drawn?.kind === "frame" ? drawn.src : null, "https://tool.example/tile");
  const none = plan(custom("a", "http://192.168.1.20:8123/", { surfaces: WIDGET, endpoints: [{ url: "http://192.168.1.20:8123/" }, { url: "https://10.0.0.2/" }] }));
  assert.equal(none?.kind === "hold" ? none.why : null, "insecure");
});

test("no widget, a widget whose path leaves the address, or one out of size: nothing is drawn", () => {
  assert.equal(plan(custom("a", "https://tool.example/", {})), null);
  for (const widget of [{ path: "//evil.example/x", w: 1, h: 1 }, { path: "/../x", w: 1, h: 1 }, { path: "/t", w: 0, h: 1 }, { path: "/t", w: 1, h: APP_WIDGET_LIMITS.span + 1 }]) {
    assert.equal(plan(custom("a", "https://tool.example/", { surfaces: { widget } })), null, JSON.stringify(widget));
  }
});

test("the editor's draft: off stores no widget, on stores a checked one, and a bad one is named at once", () => {
  const meta = readAppMeta(custom("a", "https://tool.example/"));
  assert.deepEqual(widgetDraft(meta), { on: true, path: "/tile", w: 3, h: 2 });
  assert.equal(widgetDraft(readAppMeta(custom("a", "https://tool.example/", {}))).on, false);
  const save = (draft: Parameters<typeof widgetFromDraft>[0], address = "https://tool.example/") => widgetFromDraft(draft, [address], WEB.ownHosts);
  assert.deepEqual(save({ on: false, path: "", w: Number.NaN, h: 0 }), { ok: true, widget: null });
  assert.deepEqual(save({ on: true, path: " /tile ", w: 2, h: 1 }), { ok: true, widget: { path: "/tile", w: 2, h: 1 } });
  for (const draft of [{ on: true, path: "tile", w: 2, h: 1 }, { on: true, path: "//x", w: 2, h: 1 }, { on: true, path: "/t", w: Number.NaN, h: 1 }, { on: true, path: "/t", w: 2, h: 13 }]) {
    assert.equal(save(draft).ok, false, JSON.stringify(draft));
  }
  const ours = save({ on: true, path: "/t", w: 1, h: 1 }, "https://x.osionos.example/");
  assert.equal(ours.ok, false);
  assert.deepEqual(surfacesProperty({ window: true, widget: null }).value, { window: true, widget: null });
});

test("the owner's apps with a widget form their own cluster, searched like the rest, and stay on Private", () => {
  const apps = [custom("with", "https://tool.example/"), custom("without", "https://plain.example/", {}), ({ _id: "pub", title: "pub", properties: [prop("published", true), prop("launchKind", "external"), prop("launchUrl", "https://p.example/"), prop("surfaces", WIDGET)] }) as unknown as PageEntry];
  const all = clusterApps(apps, "", () => false);
  assert.deepEqual(all.widgets.map((app) => app._id), ["with"]);
  assert.deepEqual(all.mine.map((app) => app._id), ["with", "without"]);
  assert.deepEqual(clusterApps(apps, "without", () => false).widgets, []);
});

test("widgets are laid in lines no wider than the grid, in order, each line as tall as its tallest", () => {
  const cell = (item: string, w: number, h: number) => ({ item, w, h });
  const rows = widgetRows("Widgets", [cell("a", 3, 2), cell("b", 2, 1), cell("c", 2, 3), cell("wide", 9, 1), cell("d", 1, 1)], 5);
  assert.deepEqual(rows, [
    { kind: "label", label: "Widgets", count: 5 },
    { kind: "widgets", label: "Widgets", cells: [cell("a", 3, 2), cell("b", 2, 1)], h: 2 },
    { kind: "widgets", label: "Widgets", cells: [cell("c", 2, 3)], h: 3 },
    { kind: "widgets", label: "Widgets", cells: [cell("wide", 5, 1)], h: 1 },
    { kind: "widgets", label: "Widgets", cells: [cell("d", 1, 1)], h: 1 },
  ]);
  assert.deepEqual(widgetRows("Widgets", [], 5), []);
  assert.equal(widgetRows("Widgets", [cell("a", 3, 2)], 0).length, 2);
});
