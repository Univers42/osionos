// Machines added over SSH in the files edition (contract h6Machines): the list keeps only machine
// rows and only the fields the Explorer shows, each state reads as one fixed line written in the app
// (ruling MS25: the desktop's free text is never shown), and every refusal maps to a fixed line.
import assert from "node:assert/strict";
import test from "node:test";

import { ApiError } from "@osionos/http-gate";
import {
  MACHINE_STATES, addFailure, connectAnswer, forgetFailure, machineNoteLines, machineStateCopy, nextPollDelay, parseLocalMachines, unreachableRoutes,
} from "../../src/features/machines/model/localMachines.ts";
import { isMachineScope } from "../../src/features/machines/model/desktopFilesFrame.ts";

const ID = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const OTHER = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

test("only ssh rows with a machine id are machines, and only the listed fields are kept", () => {
  const machines = parseLocalMachines({
    systems: [
      { id: "local", label: "This computer", kind: "local", databases: 2 },
      { id: ID, label: "Studio", kind: "ssh", databases: 0, state: "ready", route: "LAN", routes: ["Wi-Fi", "LAN"], host: "10.0.0.2", user: "alice", key: "/k" },
      { id: "not-a-uuid", label: "Broken", kind: "ssh", state: "ready" },
      { id: OTHER, label: "  ", kind: "ssh", state: "ready" },
      { id: ID.toUpperCase(), label: "Shouting", kind: "ssh" },
      { id: OTHER, label: "Old box", kind: "address", databases: 1 },
    ],
  });
  assert.deepEqual(machines, [
    { id: ID, label: "Studio", state: "ready", route: "LAN", routes: ["Wi-Fi", "LAN"], notes: [] },
    { id: ID.toUpperCase(), label: "Shouting", state: "connecting", route: null, routes: [], notes: [] },
  ]);
});

test("an unknown state, a route not listed, and a malformed answer are read safely", () => {
  assert.deepEqual(parseLocalMachines({ systems: [{ id: ID, label: "Studio", kind: "ssh", state: "pwned", route: "Elsewhere", routes: ["LAN", 3, "LAN"] }] }), [
    { id: ID, label: "Studio", state: "connecting", route: null, routes: ["LAN"], notes: [] },
  ]);
  assert.deepEqual(parseLocalMachines(null), []);
  assert.deepEqual(parseLocalMachines({ systems: "x" }), []);
  assert.deepEqual(parseLocalMachines({ systems: [null, 7] }), []);
});

test("connect answers its state and route, read with the same rules", () => {
  assert.deepEqual(connectAnswer({ state: "ready", route: "Tailnet" }, ["Wi-Fi", "Tailnet"]), { state: "ready", route: "Tailnet" });
  assert.deepEqual(connectAnswer({ state: "offline", route: null }, ["Wi-Fi"]), { state: "offline", route: null });
  assert.deepEqual(connectAnswer({ state: "ready", route: "Mars" }, ["Wi-Fi"]), { state: "ready", route: null });
});

const NO_COPY = { macLine: null, connect: null, forget: false };
const KEY_CHANGED = "None of this machine's addresses answered as the machine you added. ASAP keeps checking. If you reinstalled or replaced it, forget it and add it again.";

test("every state has its fixed line, its action labels and a text equivalent of its dot", () => {
  assert.deepEqual([...MACHINE_STATES], ["ready", "connecting", "offline", "needs-key", "key-changed", "no-ssh", "no-sftp", "unsupported", "idle"]);
  assert.deepEqual(machineStateCopy("idle", false), { ...NO_COPY, status: "Not connected", tone: "warning", line: null });
  assert.deepEqual(machineStateCopy("ready", false), { ...NO_COPY, status: "Connected", tone: "success", line: null });
  assert.deepEqual(machineStateCopy("connecting", false), { ...NO_COPY, status: "Connecting", tone: "warning", line: "Connecting…" });
  assert.deepEqual(machineStateCopy("offline", false), { ...NO_COPY, status: "Offline", tone: "danger", line: "Can't reach this machine on any of its routes.", connect: "Connect now" });
  assert.deepEqual(machineStateCopy("needs-key", false), {
    ...NO_COPY, status: "Needs your key", tone: "warning", connect: "Connect",
    line: "This machine does not accept your SSH key yet. Add your public key (~/.ssh/id_ed25519.pub on this computer) to ~/.ssh/authorized_keys on it. Then press Connect.",
  });
  assert.equal(machineStateCopy("needs-key", true).macLine, "If your key has a passphrase, run ssh-add --apple-use-keychain first.");
  assert.equal(machineStateCopy("offline", true).macLine, null);
  assert.deepEqual(machineStateCopy("key-changed", false), { ...NO_COPY, status: "Identity changed", tone: "danger", line: KEY_CHANGED, connect: "Connect", forget: true });
  assert.deepEqual(machineStateCopy("no-ssh", false), { ...NO_COPY, status: "No ssh client", tone: "danger", line: "This computer has no ssh client." });
  assert.deepEqual(machineStateCopy("no-sftp", false), {
    ...NO_COPY, status: "No file access", tone: "danger", line: "This machine does not offer file access over SSH. Press Connect after enabling it.", connect: "Connect",
  });
  assert.deepEqual(machineStateCopy("unsupported", false), {
    ...NO_COPY, status: "Not supported", tone: "danger", line: "ASAP can't connect to machines from this computer's data folder.",
  });
});

test("unsupported and idle are known states, not the connecting fallback", () => {
  assert.equal(parseLocalMachines({ systems: [{ id: ID, label: "Studio", kind: "ssh", state: "unsupported" }] })[0]?.state, "unsupported");
  assert.equal(parseLocalMachines({ systems: [{ id: ID, label: "Studio", kind: "ssh", state: "idle" }] })[0]?.state, "idle");
});

test("notes keep only a listed route with the one literal note, once each, at most 6", () => {
  const routes = ["A", "B", "C", "D", "E", "F", "G"];
  const read = (notes: unknown) => parseLocalMachines({ systems: [{ id: ID, label: "S", kind: "ssh", state: "ready", routes, notes }] })[0]?.notes;
  assert.deepEqual(read([{ route: "B", note: "not-this-machine" }]), ["B"]);
  assert.deepEqual(read([{ route: "Z", note: "not-this-machine" }, { route: "A", note: "other" }, { route: "A" }, { note: "not-this-machine" }, null, 7, "A"]), []);
  assert.deepEqual(read([{ route: "A", note: "not-this-machine" }, { route: "A", note: "not-this-machine" }]), ["A"]);
  assert.deepEqual(read(routes.map((route) => ({ route, note: "not-this-machine" }))), routes.slice(0, 6));
  assert.deepEqual(read("x"), []);
  assert.deepEqual(read(undefined), []);
});

test("note lines show for ready, connecting and key-changed, as plain text per route", () => {
  const base = { id: ID, label: "S", state: "ready" as const, route: null, routes: ["<b>Wi-Fi</b>", "LAN"], notes: ["<b>Wi-Fi</b>", "LAN"] };
  const lines = ["<b>Wi-Fi</b> answered as another machine and is skipped.", "LAN answered as another machine and is skipped."];
  for (const state of ["ready", "connecting", "key-changed"] as const) assert.deepEqual(machineNoteLines({ ...base, state }), lines, state);
  for (const state of ["offline", "needs-key", "no-ssh", "no-sftp", "unsupported"] as const) assert.deepEqual(machineNoteLines({ ...base, state }), [], state);
  assert.deepEqual(machineNoteLines({ ...base, notes: [] }), []);
});

test("the 502 route list is read strictly: name up to 40 characters, two results, at most 6", () => {
  const list = (routes: unknown) => unreachableRoutes(new ApiError("unreachable", 502, "API_ERROR", { routes }));
  assert.deepEqual(list([{ name: "Wi-Fi", result: "unreachable" }, { name: "LAN", result: "timeout" }]), ["Wi-Fi: no answer", "LAN: timed out"]);
  assert.deepEqual(list([{ name: "x".repeat(41), result: "timeout" }, { name: "", result: "timeout" }, { name: "A", result: "refused" }, { name: 3, result: "timeout" }, { name: "B" }, null, "C"]), []);
  assert.deepEqual(list([{ name: "x".repeat(40), result: "timeout" }]), [`${"x".repeat(40)}: timed out`]);
  assert.equal(list(Array.from({ length: 9 }, (_, i) => ({ name: `R${i}`, result: "unreachable" }))).length, 6);
  assert.deepEqual(list("x"), []);
  assert.deepEqual(unreachableRoutes(new ApiError("unreachable", 502, "API_ERROR", { message: "10.0.0.2" })), []);
  assert.deepEqual(unreachableRoutes(new ApiError("unreachable", 502, "API_ERROR")), []);
  assert.deepEqual(unreachableRoutes(new Error("x")), []);
});

test("an unreachable add says its fixed line, then one line per route the desktop tried", () => {
  const fixed = "ASAP could not reach this machine on any route.";
  const details = { routes: [{ name: "Wi-Fi", result: "unreachable" }, { name: "VPN", result: "timeout" }], message: "host 10.0.0.2" };
  assert.equal(addFailure(new ApiError("unreachable", 502, "API_ERROR", details)), `${fixed}\nWi-Fi: no answer\nVPN: timed out`);
  assert.equal(addFailure(new ApiError("unreachable", 502, "API_ERROR")), fixed);
});

test("each refusal of an add reads as its own fixed line, never the desktop's text", () => {
  const said = (status: number, error: string, message = "host 10.0.0.2 said no") => addFailure(new ApiError(error, status, "API_ERROR", { message }));
  assert.equal(said(403, "system_declined"), "You declined this machine in ASAP's box, so nothing was added.");
  assert.equal(said(409, "routes_disagree"), "These routes reach different computers. Keep only the routes to this machine.");
  assert.equal(said(409, "system_exists"), "This machine is already in the Explorer.");
  assert.equal(said(429, "busy"), "Answer the box ASAP is already showing, then try again.");
  assert.equal(said(503, "locked"), "The keychain did not open ASAP's saved machines. Quit ASAP, open it again and choose Allow.");
  assert.equal(said(422, "bad_label"), "ASAP refused these details. Check the name, user, port and addresses.");
  assert.equal(said(422, "weak_host_key"), "This machine's host key is too weak for ASAP to trust (RSA under 2048 bits). Give it a newer key, then add it again.");
  assert.equal(said(422, "system_refused"), "This ASAP cannot add machines on this system yet.");
  assert.equal(said(500, "kaboom"), "ASAP could not add this machine. Try again.");
  assert.equal(addFailure(new Error("network down 10.0.0.2")), "ASAP could not add this machine. Try again.");
});

test("forgetting a machine still in use says so in a fixed line", () => {
  assert.equal(forgetFailure(new ApiError("system_in_use", 409, "API_ERROR")), "Databases attached from this machine still use it. Detach them in Settings, then forget it.");
  assert.equal(forgetFailure(new ApiError("x", 500, "API_ERROR")), "ASAP could not forget this machine. Try again.");
  assert.equal(forgetFailure(new ApiError("machine_not_forgotten", 500, "API_ERROR")), "ASAP could not remove this machine's files, so it stays listed. Try again.");
});

test("polling is quick only while a machine's state can change on its own", () => {
  const ready = { id: ID, label: "a", state: "ready" as const, route: "LAN", routes: ["LAN"], notes: [] };
  assert.equal(nextPollDelay([]), 30_000);
  assert.equal(nextPollDelay([ready]), 30_000);
  for (const state of ["connecting", "offline", "key-changed"] as const) assert.equal(nextPollDelay([ready, { ...ready, id: OTHER, state }]), 5_000, state);
  for (const state of ["needs-key", "no-sftp", "no-ssh", "unsupported", "idle"] as const) assert.equal(nextPollDelay([{ ...ready, state }]), 30_000, state);
});

test("a frame is scoped to a machine only by a UUID", () => {
  assert.equal(isMachineScope(ID), true);
  assert.equal(isMachineScope(ID.toUpperCase()), true);
  for (const value of ["", "local", `${ID}x`, "../etc", "6f1c2a3b4d5e4f608a7b9c0d1e2f3a4b", null, 7]) assert.equal(isMachineScope(value), false, String(value));
});
