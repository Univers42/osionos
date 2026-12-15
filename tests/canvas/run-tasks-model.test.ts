// The files edition's Run panel (groot ADR 0109 U4, ruling WB37-WB44): the app tells a frame to
// show the folder's tasks, a refusal's why reads as one fixed line, and a run names a task only by
// its root, index and list hash, never by its command text.
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";

import { EDITOR_RUN, readAppToEditor } from "../../src/features/machines/model/editorFrameProtocol.ts";
import { wireError } from "../../src/features/ide/vfs/nodeFsClient.ts";
import { TERMINAL_FULL_MESSAGE } from "../../src/features/ide/model/localPty.ts";
import { RUN_MACHINE_NOTE, readTaskList, runTaskRequest, startedRunNotice, taskRefusalCopy } from "../../src/editor-client/tasksModel.ts";

test("the app's run message reaches a frame and nothing rides along on it", () => {
  assert.deepEqual(readAppToEditor({ type: EDITOR_RUN }), { type: EDITOR_RUN });
  assert.deepEqual(readAppToEditor({ type: EDITOR_RUN, command: "make" }), { type: EDITOR_RUN });
});

test("every task why main sends survives the wire and reads as one fixed line", () => {
  const generic = taskRefusalCopy(new Error("other"));
  for (const why of ["task-changed", "platform", "tasks-off", "terminal-full", "ticket", "busy", "unsafe-name", "too-large", "machine"]) {
    const error = wireError("Unsupported", why);
    assert.equal((error as { detail?: string }).detail, why, why);
    assert.notEqual(taskRefusalCopy(error), generic, why);
  }
  assert.equal(taskRefusalCopy(wireError("NoSpace", "terminal-full")), TERMINAL_FULL_MESSAGE);
  assert.equal(taskRefusalCopy(wireError("Unsupported", "machine")), RUN_MACHINE_NOTE);
});

test("a run request holds the root, the index and the hash, whatever else the caller has", () => {
  const task = { id: 2, label: "build", source: "npm", supported: true, command: "npm run build" };
  const request = runTaskRequest("r1", task.id, "f".repeat(64));
  assert.deepEqual(Object.keys(request).sort(), ["id", "listHash", "root"]);
  assert.deepEqual(request, { root: "r1", id: 2, listHash: "f".repeat(64) });
});

test("main's list is kept only when every row has the shape the panel draws", () => {
  const row = { id: 0, label: "build", source: "npm", supported: true };
  assert.deepEqual(readTaskList({ ok: true, tasks: [row], listHash: "h" }), { tasks: [row], listHash: "h" });
  assert.equal(readTaskList({ tasks: [{ ...row, source: "shell" }], listHash: "h" }), null);
  assert.equal(readTaskList({ tasks: [{ ...row, id: "0" }], listHash: "h" }), null);
  assert.equal(readTaskList({ tasks: [null], listHash: "h" }), null);
  assert.equal(readTaskList({ tasks: [row] }), null);
});

test("the compiler refuses a run request with command text or a label for its index (WB44)", () => {
  const file = fileURLToPath(new URL("./fixtures/run-task-request.check.ts", import.meta.url));
  const program = ts.createProgram([file], {
    noEmit: true, strict: true, skipLibCheck: true, types: [], allowImportingTsExtensions: true,
    module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022,
  });
  const problems = ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
  assert.deepEqual(problems, []);
});

// Seen in the packaged smoke (WB43): the run started, but the dock stayed on Problems, so the hidden
// terminal view never sized its tab and npm never ran. A started run shows the dock; a cancel does not.
test("a started task asks the page to show the terminal dock, a cancelled one stays quiet", () => {
  const shown: string[] = [];
  const show = (): void => { shown.push("terminal"); };
  assert.equal(startedRunNotice({ ok: true, ran: false }, "build", show), null);
  assert.deepEqual(shown, []);
  assert.equal(startedRunNotice({ ok: true, ran: true }, "build", show), "“build” started in a new terminal tab.");
  assert.deepEqual(shown, ["terminal"]);
});
