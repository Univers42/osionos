// "Add a machine" in the files edition: the form's rules mirror the desktop's so a refusal is said
// before the request, the route rows keep their priority order, each route is sent under its kind's
// name made unique, and every refusal reads as one fixed line written here, never the server's text.
import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_ROUTES, ROUTE_KINDS, addMachineBody, applyRouteAction, emptyMachineDraft, addRouteRow, formProblems, isValidHost, isValidUser, moveRouteRow, removeRouteRow,
  routeNames, type AddMachineDraft, type RouteRow,
} from "../../src/features/machines/model/addLocalMachineForm.ts";

const row = (key: number, kind: RouteRow["kind"], host: string): RouteRow => ({ key, kind, host });
const draft = (patch: Partial<AddMachineDraft> = {}): AddMachineDraft => ({
  label: "Studio", user: "", port: "22", routes: [row(1, "Wi-Fi", "studio.local"), row(2, "Tailnet", "100.64.0.7")], ...patch,
});

test("the route kinds are the five the owner picks from, in this order", () => {
  assert.deepEqual([...ROUTE_KINDS], ["Wi-Fi", "LAN", "VPN", "Tailnet", "Other"]);
  assert.equal(MAX_ROUTES, 6);
});

test("a host is an IP literal without zone or brackets, or a plain name", () => {
  for (const host of ["192.168.1.20", "studio.local", "my_box-2", "fe80::1", "2001:db8::42", "::1", "a".repeat(253)]) assert.equal(isValidHost(host), true, host);
  for (const host of ["", "-studio", "fe80::1%en0", "[fe80::1]", "a".repeat(254), "studio local", "host;rm", "1:2:3", "ünïcode"]) assert.equal(isValidHost(host), false, host);
});

test("a user is 1 to 32 plain characters not starting with a dash", () => {
  for (const user of ["alice", "a.b_c-d", "x".repeat(32)]) assert.equal(isValidUser(user), true, user);
  for (const user of ["", "-oProxyCommand", "x".repeat(33), "al ice", "root@host"]) assert.equal(isValidUser(user), false, user);
});

test("each route is named after its kind, a repeated kind gets a number", () => {
  assert.deepEqual(routeNames([row(1, "LAN", "a"), row(2, "Wi-Fi", "b"), row(3, "LAN", "c"), row(4, "LAN", "d")]), ["LAN", "Wi-Fi", "LAN 2", "LAN 3"]);
});

test("rows move up and down, never past either end", () => {
  const rows = [row(1, "Wi-Fi", "a"), row(2, "LAN", "b"), row(3, "VPN", "c")];
  assert.deepEqual(moveRouteRow(rows, 2, -1).map((r) => r.key), [1, 3, 2]);
  assert.deepEqual(moveRouteRow(rows, 0, 1).map((r) => r.key), [2, 1, 3]);
  assert.equal(moveRouteRow(rows, 0, -1), rows);
  assert.equal(moveRouteRow(rows, 2, 1), rows);
});

test("a fallback route is added up to six, and the last row is never removed", () => {
  let rows = [row(1, "Wi-Fi", "a")];
  for (let key = 2; key <= 8; key += 1) rows = addRouteRow(rows, key);
  assert.equal(rows.length, MAX_ROUTES);
  assert.deepEqual(rows[1], { key: 2, kind: "LAN", host: "" });
  assert.deepEqual(removeRouteRow(rows, 0).map((r) => r.key), [2, 3, 4, 5, 6]);
  assert.deepEqual(removeRouteRow([row(1, "Wi-Fi", "a")], 0).map((r) => r.key), [1]);
});

test("a well-formed form has no problem and sends routes in priority order", () => {
  assert.deepEqual(formProblems(draft()), {});
  assert.deepEqual(addMachineBody(draft()), {
    kind: "ssh", label: "Studio", routes: [{ name: "Wi-Fi", host: "studio.local" }, { name: "Tailnet", host: "100.64.0.7" }],
  });
  assert.deepEqual(addMachineBody(draft({ label: "  Studio  ", user: "alice", port: "2222" })), {
    kind: "ssh", label: "Studio", user: "alice", port: 2222, routes: [{ name: "Wi-Fi", host: "studio.local" }, { name: "Tailnet", host: "100.64.0.7" }],
  });
});

test("each field's problem is one fixed line, and a form with one sends nothing", () => {
  const bad = draft({ label: "", user: "-x", port: "70000", routes: [row(1, "LAN", "bad host"), row(2, "VPN", "")] });
  assert.deepEqual(formProblems(bad), {
    label: "Give the machine a name of 1 to 80 characters.",
    user: "A user name is 1 to 32 letters, digits, dots, dashes or underscores, and does not start with a dash.",
    port: "The port is a number from 1 to 65535.",
    routes: { 1: "Enter a host name or an IP address, without brackets.", 2: "Enter a host name or an IP address, without brackets." },
  });
  assert.equal(addMachineBody(bad), null);
  assert.equal(formProblems(draft({ label: "x".repeat(81) })).label, "Give the machine a name of 1 to 80 characters.");
  assert.equal(formProblems(draft({ label: "a‮b" })).label, "Give the machine a name of 1 to 80 characters.");
  assert.equal(formProblems(draft({ port: "0" })).port, "The port is a number from 1 to 65535.");
  assert.equal(formProblems(draft({ port: "22.5" })).port, "The port is a number from 1 to 65535.");
});

test("a new form starts on port 22 with one Wi-Fi route and nothing typed", () => {
  const fresh = emptyMachineDraft();
  assert.deepEqual(fresh, { label: "", user: "", port: "22", routes: [{ key: 0, kind: "Wi-Fi", host: "" }] });
  fresh.routes[0].host = "typed";
  assert.equal(emptyMachineDraft().routes[0].host, "", "each call is a new draft, so a typed host never comes back");
});

test("a row's buttons move, remove and add rows; a move at either end leaves the order as it is", () => {
  const rows = [row(0, "Wi-Fi", "a"), row(1, "LAN", "b")];
  assert.deepEqual(applyRouteAction(rows, { kind: "move", index: 1, by: -1 }, 9).map((each) => each.key), [1, 0]);
  assert.equal(applyRouteAction(rows, { kind: "move", index: 0, by: -1 }, 9), rows);
  assert.equal(applyRouteAction(rows, { kind: "move", index: 1, by: 1 }, 9), rows);
  assert.deepEqual(applyRouteAction(rows, { kind: "remove", index: 0 }, 9).map((each) => each.key), [1]);
  assert.deepEqual(applyRouteAction(rows, { kind: "add" }, 9).at(-1), { key: 9, kind: "VPN", host: "" });
});
