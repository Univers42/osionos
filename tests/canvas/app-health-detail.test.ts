// What the app's info shows of one address (asap#275, ruling apps-os AO20): read field by field
// from the desktop's message, kept in memory only, and worded for someone who did not set the
// network up.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { connectAppHealth, useAppHealthStore, type AppHealthBridge, type AppHealthEntry } from "@/features/marketplace/model/appHealth";
import { DETAIL_LIMITS, healthDetailLines, networkLabel, readHealthDetail, withHealthDetail } from "@/features/marketplace/model/appHealthDetail";
import { AppAddressList } from "@/features/marketplace/ui/AppAddressInfo";

const FORMAT = { time: (at: number) => `time:${at}`, date: (at: number) => `date:${at}` };
const seen = {
  appId: "a1", endpointId: "primary", origin: "https://nas.example:8443", state: "up", failures: 0, ok: true, outcome: "up", checkedAt: 1000,
  addresses: ["192.168.1.50", "fd00::50"], resolved: "lan", status: 200, dnsMs: 0.4, httpMs: 12.6, error: null,
  certificate: { issuer: "Home CA", expiresAt: 2000, trusted: false },
};

test("a check's answer becomes the lines the owner reads, in order, and a fact nobody saw has no line", () => {
  const detail = readHealthDetail(seen);
  assert.ok(detail);
  assert.deepEqual(healthDetailLines(detail, FORMAT), [
    { label: "Address", value: "https://nas.example:8443" },
    { label: "Resolves to", value: "192.168.1.50 (IPv4), fd00::50 (IPv6)" },
    { label: "Where that is", value: "Your network" },
    { label: "Answer", value: "HTTP 200" },
    { label: "Name lookup", value: "under 1 ms" },
    { label: "Time to answer", value: "13 ms" },
    { label: "Certificate", value: "Home CA, until date:2000, not trusted by this computer" },
    { label: "Last check", value: "time:1000" },
  ]);
  const down = readHealthDetail({ origin: "http://192.168.1.9", addresses: ["192.168.1.9"], resolved: "lan", error: "net::ERR_CONNECTION_REFUSED", httpMs: 3, checkedAt: 5 });
  assert.ok(down);
  assert.deepEqual(healthDetailLines(down, FORMAT).map((line) => line.label), ["Address", "Resolves to", "Where that is", "Failure", "Time to answer", "Last check"]);
});

test("a message is read field by field: a wrong type is a missing fact, never a thrown error or a drawn object", () => {
  assert.equal(readHealthDetail(null), null);
  assert.equal(readHealthDetail({ appId: "a1" }), null, "no address, no detail");
  const odd = readHealthDetail({
    origin: "http://x", addresses: [1, "", "10.0.0.1", { toString: () => "evil" }], resolved: 7, status: "200", dnsMs: -1, httpMs: Number.NaN,
    error: "x".repeat(DETAIL_LIMITS.text + 1), certificate: { issuer: "CA" }, checkedAt: "now",
  });
  assert.deepEqual(odd, { origin: "http://x", addresses: ["10.0.0.1"], checkedAt: null, network: null, status: null, lookupMs: null, answerMs: null, error: null, certificate: null });
  const many = readHealthDetail({ origin: "http://x", addresses: Array.from({ length: 40 }, (_, n) => `10.0.0.${n}`) });
  assert.equal(many?.addresses.length, DETAIL_LIMITS.addresses);
});

test("where an address is, in the owner's words", () => {
  assert.equal(networkLabel("loopback"), "This computer");
  assert.equal(networkLabel("lan+public"), "Your network and the internet");
  assert.equal(networkLabel("tailnet"), "Your tailnet");
  for (const unknown of [null, "", "mars", "lan+mars", "toString"]) assert.equal(networkLabel(unknown), null, String(unknown));
});

test("details are kept by app and address; a removed address leaves and takes an empty app with it", () => {
  let details = withHealthDetail({}, seen);
  details = withHealthDetail(details, { ...seen, endpointId: "e2", origin: "http://10.0.0.2" });
  assert.deepEqual(Object.keys(details.a1), ["primary", "e2"]);
  details = withHealthDetail(details, { appId: "a1", endpointId: "e2", origin: "http://10.0.0.2", state: "removed" });
  assert.deepEqual(Object.keys(details.a1), ["primary"]);
  assert.equal(withHealthDetail(details, { appId: "a1", endpointId: "primary", state: "nonsense" }), details, "a message with no address changes nothing");
  assert.deepEqual(withHealthDetail(details, { appId: "a1", endpointId: "primary", state: "removed" }), {});
  assert.equal(withHealthDetail(details, { endpointId: "primary" }), details);
});

test("the info draws what is known at once, says so when nothing is, and promises nothing leaves the device", () => {
  const draw = (props: Omit<React.ComponentProps<typeof AppAddressList>, "onCheck">) => renderToStaticMarkup(React.createElement(AppAddressList, { ...props, onCheck: () => undefined }));
  assert.match(draw({ details: undefined, states: undefined }), /Not checked from this device yet\./);
  assert.match(draw({ details: undefined, states: { primary: "checking" } }), /Checking from this device\./);
  const drawn = draw({ details: withHealthDetail({}, seen).a1, states: { primary: "up" } });
  assert.match(drawn, /Answering/);
  assert.match(drawn, /<dt[^>]*>Resolves to<\/dt><dd[^>]*>192\.168\.1\.50 \(IPv4\), fd00::50 \(IPv6\)<\/dd>/);
  assert.match(drawn, /None of this leaves it\./);
});

test("the store keeps a message's detail beside its state, and drops both when the address is removed", () => {
  let tell: (change: AppHealthEntry) => void = () => undefined;
  const bridge: AppHealthBridge = { list: async () => [], check: () => undefined, onChange: (listener) => { tell = listener; return () => undefined; } };
  assert.equal(connectAppHealth({ osionosDesktop: { appHealth: bridge } }), true);
  tell(seen as unknown as AppHealthEntry);
  assert.equal(useAppHealthStore.getState().byApp.a1?.primary, "up");
  assert.equal(useAppHealthStore.getState().details.a1?.primary.status, 200);
  tell({ appId: "a1", endpointId: "primary", state: "removed" });
  assert.deepEqual([useAppHealthStore.getState().byApp, useAppHealthStore.getState().details], [{}, {}]);
});

test("AO20: the files that hold and draw these details make no request and store nothing", () => {
  for (const file of ["src/features/marketplace/model/appHealthDetail.ts", "src/features/marketplace/model/appHealth.ts", "src/features/marketplace/ui/AppAddressInfo.tsx"]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|shared\/api/, file);
  }
});
