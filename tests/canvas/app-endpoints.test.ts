// Apps OS S1 (ruling AO13–AO18): an app record carries an ordered list of addresses, a v1
// record reads as one primary endpoint equal to its launchUrl (AO14), the bridge's default
// address answers stay byte-identical (AO15), and a healthPath can never leave the endpoint
// origin (AO18).

import assert from "node:assert/strict";
import test from "node:test";

import type { PageEntry } from "../../src/entities/page/index.ts";

const { readAppMeta } = await import("../../src/features/marketplace/model/appMeta.ts");
const { readEndpoints, classOfAddress, healthPathOf, healthUrl } = await import("../../src/features/marketplace/model/appEndpoints.ts");
const { normalizeAppAddress } = await import("../../scripts/bridge-custom-app-rules.mjs");
const { customAppDraft, customAppLink } = await import("../../src/features/marketplace/model/customApp.ts");

const prop = (key: string, value: unknown) => ({ key, label: key, type: "text", value });
const app = (properties: ReturnType<typeof prop>[]) => ({ _id: "a", title: "Router", properties }) as unknown as PageEntry;

test("a v1 record reads as one primary endpoint equal to its normalised launchUrl (AO14)", () => {
  const meta = readAppMeta(app([prop("launchUrl", "router.example:8443")]));
  assert.equal(meta.endpoints.length, 1);
  const [primary] = meta.endpoints;
  assert.equal(primary.id, "primary");
  assert.equal(primary.url, "https://router.example:8443/");
  assert.equal(primary.label, "router.example:8443");
  assert.equal(primary.origin, "https://router.example:8443");
  assert.equal(primary.network, "named");
  assert.equal(primary.healthPath, null);
  assert.deepEqual(readEndpoints(undefined, "router.example:8443"), meta.endpoints);
});

test("readEndpoints keeps valid entries in order and drops a refused one", () => {
  const raw = [
    { url: "192.168.1.20:8123", label: "Office LAN" },
    { url: "http://169.254.169.254/latest/meta-data" },
    { url: "100.101.1.2", id: "tail" },
    { url: "grafana.example.com" },
  ];
  const endpoints = readEndpoints(raw, "https://fallback.example/");
  assert.deepEqual(endpoints.map((e) => e.url), ["http://192.168.1.20:8123/", "http://100.101.1.2/", "https://grafana.example.com/"]);
  assert.equal(endpoints[0].label, "Office LAN");
  assert.equal(endpoints[0].id, "e0");
  assert.equal(endpoints[1].id, "tail");
  assert.equal(endpoints[2].id, "e2");
  assert.equal(endpoints[2].label, "grafana.example.com");
});

test("readEndpoints keeps at most 8 endpoints and the first of a duplicate origin", () => {
  const ten = Array.from({ length: 10 }, (_, i) => ({ url: `https://h${i}.example.com/` }));
  assert.equal(readEndpoints(ten, "").length, 8);
  const duplicate = readEndpoints([{ url: "https://a.example/", label: "first" }, { url: "https://a.example/other", label: "second" }], "");
  assert.equal(duplicate.length, 1);
  assert.equal(duplicate[0].label, "first");
});

test("when no entry survives the launchUrl is the primary endpoint, or none (AO14)", () => {
  const fallback = readEndpoints([{ url: "http://169.254.1.1/" }], "https://ok.example/");
  assert.equal(fallback.length, 1);
  assert.equal(fallback[0].id, "primary");
  assert.equal(fallback[0].url, "https://ok.example/");
  assert.deepEqual(readEndpoints("not-an-array", "http://127.0.0.1:3000/"), []);
  assert.deepEqual(readEndpoints(undefined, ""), []);
  assert.deepEqual(readAppMeta(app([])).endpoints, []);
});

test("classOfAddress maps each address kind to its endpoint class", () => {
  assert.equal(classOfAddress("loopback", "127.0.0.1"), "loopback");
  assert.equal(classOfAddress("private", "192.168.1.20"), "lan");
  assert.equal(classOfAddress("private", "100.101.1.2"), "tailnet");
  assert.equal(classOfAddress("private", "[fd7a:115c:a1e0::1]"), "tailnet");
  assert.equal(classOfAddress("private", "[fd00::1]"), "lan");
  assert.equal(classOfAddress("public", "8.8.8.8"), "public");
  assert.equal(classOfAddress("name", "grafana.example.com"), "named");
});

test("readEndpoints classifies each endpoint's network", () => {
  const raw = [
    { url: "192.168.1.20:8123" },
    { url: "100.101.1.2" },
    { url: "[fd7a:115c:a1e0::1]" },
    { url: "[fd00::1]" },
    { url: "8.8.8.8" },
    { url: "grafana.example.com" },
  ];
  assert.deepEqual(readEndpoints(raw, "").map((e) => e.network), ["lan", "tailnet", "tailnet", "lan", "public", "named"]);
});

test("the default address answer keeps its exact shape and refusals (AO15)", () => {
  assert.deepEqual(normalizeAppAddress("192.168.1.20:8123"), { ok: true, url: "http://192.168.1.20:8123/", displayHost: "192.168.1.20:8123", isPrivate: true });
  assert.equal(normalizeAppAddress("127.0.0.1:3000").ok, false);
  assert.equal(normalizeAppAddress("printer.local").ok, false);
  assert.equal(normalizeAppAddress("169.254.1.1").ok, false);
  assert.equal(normalizeAppAddress("169.254.1.1", { allowLocal: true }).ok, false);
  assert.equal(normalizeAppAddress("0.0.0.0", { allowLocal: true }).ok, false);
  assert.equal(normalizeAppAddress("example.com:0", { allowLocal: true }).ok, false);
});

test("an address typed without a scheme opens over http on the owner's own network, https elsewhere", () => {
  const urlOf = (typed: string) => { const read = normalizeAppAddress(typed, { allowLocal: true }); return read.ok ? read.url : read.reason; };
  const own = [
    ["192.168.1.20:8123", "http://192.168.1.20:8123/"],
    ["10.0.0.5", "http://10.0.0.5/"],
    ["100.100.1.2:3000/admin?x=1", "http://100.100.1.2:3000/admin?x=1"],
    ["[fd00::50]:8080", "http://[fd00::50]:8080/"],
    ["127.0.0.1:4877", "http://127.0.0.1:4877/"],
    ["[::1]:8080", "http://[::1]:8080/"],
    ["localhost:3000", "http://localhost:3000/"],
    ["homeassistant.local:8123", "http://homeassistant.local:8123/"],
    ["router", "http://router/"],
    ["192.168.1.20:80", "http://192.168.1.20/"],
    ["100.64.0.1", "http://100.64.0.1/"],
    ["[fd00::1]:8080", "http://[fd00::1]:8080/"],
    ["nas:5000", "http://nas:5000/"],
  ];
  for (const [typed, url] of own) assert.equal(urlOf(typed), url, typed);
  const kept = [
    ["192.168.1.20:443", "https://192.168.1.20/"],
    ["nas.local:443/ui", "https://nas.local/ui"],
    ["https://192.168.1.20:8123", "https://192.168.1.20:8123/"],
    ["HTTPS://nas.local", "https://nas.local/"],
    ["http://192.168.1.20:443", "http://192.168.1.20:443/"],
    ["example.com", "https://example.com/"],
    ["example.com:8080", "https://example.com:8080/"],
    ["example.com:8123", "https://example.com:8123/"],
    ["nas.lan:5000", "https://nas.lan:5000/"],
    ["HTTP://192.168.1.20", "http://192.168.1.20/"],
    ["93.184.216.34:8080", "https://93.184.216.34:8080/"],
    ["[2606:4700::1111]", "https://[2606:4700::1111]/"],
    ["nas.tailnet.ts.net", "https://nas.tailnet.ts.net/"],
  ];
  for (const [typed, url] of kept) assert.equal(urlOf(typed), url, typed);
  for (const typed of ["169.254.1.1", "0.0.0.0", "192.168.1.20:0", "user@192.168.1.20"]) assert.equal(normalizeAppAddress(typed, { allowLocal: true }).ok, false, typed);
  assert.equal(normalizeAppAddress("192.168.1.20:8123").ok && normalizeAppAddress("192.168.1.20:8123", {}).ok, true);
  for (const typed of ["localhost:3000", "127.0.0.1:4877", "nas:5000", "[::ffff:127.0.0.1]"]) assert.equal(normalizeAppAddress(typed).ok, false, `the hosted rule still refuses ${typed}`);
  assert.equal(urlOf("[::ffff:127.0.0.1]"), "http://[::ffff:7f00:1]/", "this device in its IPv4-mapped form, as before, now over http");
});

test("allowLocal accepts loopback and local-only names with their kind", () => {
  const loopback = normalizeAppAddress("127.0.0.1:3000", { allowLocal: true });
  assert.equal(loopback.ok && loopback.kind, "loopback");
  assert.equal(loopback.ok && loopback.isPrivate, false);
  const v6 = normalizeAppAddress("[::1]:8080", { allowLocal: true });
  assert.equal(v6.ok && v6.kind, "loopback");
  const named = normalizeAppAddress("printer.local", { allowLocal: true });
  assert.equal(named.ok && named.kind, "name");
  const explicit = normalizeAppAddress("192.168.1.20:8123", { allowLocal: false });
  assert.equal(explicit.ok && explicit.kind, "private");
  assert.equal(explicit.ok && explicit.isPrivate, true);
  const endpoints = readEndpoints([{ url: "http://127.0.0.1:3000/" }], "", { allowLocal: true });
  assert.equal(endpoints.length, 1);
  assert.equal(endpoints[0].network, "loopback");
  assert.deepEqual(readEndpoints([{ url: "http://127.0.0.1:3000/" }], ""), []);
});

test("tunnelled loopback (6to4, NAT64) stays refused in every mode", () => {
  for (const url of ["http://[2002:7f00:1::]/", "http://[64:ff9b::7f00:1]/"]) {
    assert.equal(normalizeAppAddress(url).ok, false, url);
    assert.equal(normalizeAppAddress(url, { allowLocal: true }).ok, false, url);
  }
  const mapped = normalizeAppAddress("http://[::ffff:127.0.0.1]/", { allowLocal: true });
  assert.equal(mapped.ok && mapped.kind, "loopback");
});

test("allowLocal reads localhost and *.localhost as loopback, other names stay named (RFC 6761)", () => {
  const raw = [{ url: "http://localhost:3000" }, { url: "http://app.localhost:5173" }, { url: "printer.local" }];
  const endpoints = readEndpoints(raw, "", { allowLocal: true });
  assert.deepEqual(endpoints.map((e) => e.network), ["loopback", "loopback", "named"]);
});

test("healthPathOf accepts a plain path and refuses anything that could leave the origin (AO18)", () => {
  assert.equal(healthPathOf("/health"), "/health");
  const refused = ["//evil.example/x", "http://10.0.0.2/", "/%2e%2e/x", "/\\evil", "/a/../b", `/${"a".repeat(256)}`, "%zz", "/%zz", "", 42, null];
  for (const bad of refused) assert.equal(healthPathOf(bad), null, String(bad));
});

test("healthUrl joins the path to the endpoint origin and keeps it", () => {
  const [endpoint] = readEndpoints([{ url: "https://a.example/", healthPath: "/health" }], "");
  assert.equal(endpoint.healthPath, "/health");
  assert.equal(healthUrl(endpoint), "https://a.example/health");
  assert.equal(healthUrl({ ...endpoint, healthPath: null }), null);
  assert.equal(healthUrl({ ...endpoint, healthPath: "@evil.example/x" }), null);
});

test("surfaces default to a window and no widget", () => {
  assert.deepEqual(readAppMeta(app([])).surfaces, { window: true, widget: null });
  assert.deepEqual(readAppMeta(app([prop("surfaces", { window: true })])).surfaces, { window: true, widget: null });
});

test("surfaces keep an explicit window:false and a valid widget", () => {
  const meta = readAppMeta(app([prop("surfaces", { window: false, widget: { path: "/w", w: 2, h: 2 } })]));
  assert.deepEqual(meta.surfaces, { window: false, widget: { path: "/w", w: 2, h: 2 } });
});

test("a widget with an unsafe path or an out-of-range size is dropped", () => {
  const widget = (w: unknown, h: unknown, path: unknown = "/w") => readAppMeta(app([prop("surfaces", { widget: { path, w, h } })])).surfaces.widget;
  assert.equal(widget(40, 2), null);
  assert.equal(widget(2, 0), null);
  assert.equal(widget(2.5, 2), null);
  assert.equal(widget(2, 2, "//evil.example/x"), null);
});

test("the web edition never honours localOnly: a loopback record reads as no endpoints and no link (AO15)", () => {
  const record = app([prop("custom", true), prop("launchUrl", "http://localhost:3000"), prop("localOnly", true)]);
  const meta = readAppMeta(record);
  assert.equal(meta.localOnly, false);
  assert.deepEqual(meta.endpoints, []);
  assert.equal(customAppLink(record), null);
  assert.equal(customAppDraft("x", "http://127.0.0.1:8080").ok, false);
});

test("a resolved address reads with the stored-address rules, and an unreachable one as null", async () => {
  const { classOfResolvedAddress } = await import("../../src/features/marketplace/model/appEndpoints.ts");
  const classes = ["127.0.0.1", "::1", "192.168.1.20", "10.0.0.5", "100.100.1.2", "fd7a:115c:a1e0::1", "fd00::1", "93.184.216.34", "2606:4700::1111"].map(classOfResolvedAddress);
  assert.deepEqual(classes, ["loopback", "loopback", "lan", "lan", "tailnet", "tailnet", "lan", "public", "public"]);
  for (const refused of ["169.254.169.254", "fe80::1", "0.0.0.0", "224.0.0.1", "::", "example.com", "", "::ffff:169.254.169.254"]) {
    assert.equal(classOfResolvedAddress(refused), null, refused);
  }
});
