// Machines added over SSH in the files edition (contract h6Machines): the list keeps only machine
// rows and only the fields the Explorer shows, each state reads as one fixed line written in the app
// (ruling MS25: the desktop's free text is never shown), and every refusal maps to a fixed line.
import assert from "node:assert/strict";
import test from "node:test";

import { ApiError } from "@osionos/http-gate";
import {
  MACHINE_STATES, addFailure, connectAnswer, forgetFailure, machineStateCopy, nextPollDelay, parseLocalMachines,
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
    { id: ID, label: "Studio", state: "ready", route: "LAN", routes: ["Wi-Fi", "LAN"] },
    { id: ID.toUpperCase(), label: "Shouting", state: "connecting", route: null, routes: [] },
  ]);
});

test("an unknown state, a route not listed, and a malformed answer are read safely", () => {
  assert.deepEqual(parseLocalMachines({ systems: [{ id: ID, label: "Studio", kind: "ssh", state: "pwned", route: "Elsewhere", routes: ["LAN", 3, "LAN"] }] }), [
    { id: ID, label: "Studio", state: "connecting", route: null, routes: ["LAN"] },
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

test("every state has its fixed line, its one action and a text equivalent of its dot", () => {
  assert.deepEqual([...MACHINE_STATES], ["ready", "connecting", "offline", "needs-key", "key-changed", "no-ssh", "no-sftp"]);
  assert.deepEqual(machineStateCopy("ready", false), { status: "Connected", tone: "success", line: null, macLine: null, action: null });
  assert.deepEqual(machineStateCopy("connecting", false), { status: "Connecting", tone: "warning", line: "Connecting…", macLine: null, action: null });
  assert.deepEqual(machineStateCopy("offline", false), { status: "Offline", tone: "danger", line: "Can't reach this machine on any of its routes.", macLine: null, action: "retry" });
  assert.deepEqual(machineStateCopy("needs-key", false), {
    status: "Needs your key", tone: "warning",
    line: "This machine does not accept your SSH key yet. Add your public key (~/.ssh/id_ed25519.pub on this computer) to ~/.ssh/authorized_keys on it.",
    macLine: null, action: "retry",
  });
  assert.equal(machineStateCopy("needs-key", true).macLine, "If your key has a passphrase, run ssh-add --apple-use-keychain first.");
  assert.equal(machineStateCopy("offline", true).macLine, null);
  assert.deepEqual(machineStateCopy("key-changed", false), {
    status: "Identity changed", tone: "danger", line: "This machine's identity changed. Forget it and add it again if you expect that.", macLine: null, action: "forget",
  });
  assert.deepEqual(machineStateCopy("no-ssh", false), { status: "No ssh client", tone: "danger", line: "This computer has no ssh client.", macLine: null, action: null });
  assert.deepEqual(machineStateCopy("no-sftp", false), { status: "No file access", tone: "danger", line: "This machine does not offer file access over SSH.", macLine: null, action: null });
});

test("each refusal of an add reads as its own fixed line, never the desktop's text", () => {
  const said = (status: number, error: string, message = "host 10.0.0.2 said no") => addFailure(new ApiError(error, status, "API_ERROR", { message }));
  assert.equal(said(403, "system_declined"), "You declined this machine in ASAP's box, so nothing was added.");
  assert.equal(said(409, "routes_disagree"), "These routes reach different computers. Keep only the routes to this machine.");
  assert.equal(said(409, "system_exists"), "This machine is already in the Explorer.");
  assert.equal(said(422, "bad_label"), "ASAP refused these details. Check the name, user, port and addresses.");
  assert.equal(said(502, "unreachable"), "No route reached this machine. Check that it is on and accepts SSH, then try again.");
  assert.equal(said(500, "kaboom"), "ASAP could not add this machine. Try again.");
  assert.equal(addFailure(new Error("network down 10.0.0.2")), "ASAP could not add this machine. Try again.");
});

test("forgetting a machine still in use says so in a fixed line", () => {
  assert.equal(forgetFailure(new ApiError("system_in_use", 409, "API_ERROR")), "Databases attached from this machine still use it. Detach them in Settings, then forget it.");
  assert.equal(forgetFailure(new ApiError("x", 500, "API_ERROR")), "ASAP could not forget this machine. Try again.");
});

test("polling is quick while a machine is not ready and slow once all are", () => {
  const ready = { id: ID, label: "a", state: "ready" as const, route: "LAN", routes: ["LAN"] };
  assert.equal(nextPollDelay([]), 30_000);
  assert.equal(nextPollDelay([ready]), 30_000);
  assert.equal(nextPollDelay([ready, { ...ready, id: OTHER, state: "connecting" as const }]), 5_000);
  assert.equal(nextPollDelay([{ ...ready, state: "needs-key" as const }]), 5_000);
});

test("a frame is scoped to a machine only by a UUID", () => {
  assert.equal(isMachineScope(ID), true);
  assert.equal(isMachineScope(ID.toUpperCase()), true);
  for (const value of ["", "local", `${ID}x`, "../etc", "6f1c2a3b4d5e4f608a7b9c0d1e2f3a4b", null, 7]) assert.equal(isMachineScope(value), false, String(value));
});
