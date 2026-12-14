// U2 data flow steps 2-4 (ruling 2026-12-14 workbench): a file frame's problems reach the Problems
// store only under a disk: uri (WB23), follow the file across a rename, leave with its frame, and a
// click opens that file's tab at the line.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";

import { useDiagnosticsStore } from "@/features/ide/model/diagnosticsStore";
import { useIdeRevealBus } from "@/features/ide/model/ideRevealBus";
import { EDITOR_DIAGNOSTICS, readEditorToApp } from "@/features/machines/model/editorFrameProtocol";
import { dropFileDiagnostics, fileProblemTarget, reportFileDiagnostics } from "@/features/machines/model/fileDiagnostics";
import { takeFileReveal } from "@/features/machines/model/machineFileTab";
import { collectPanes } from "@/widgets/workspace-grid/model/layoutTree";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";

const KEY = "abcdefghij0123456789";
const OTHER = "zyxwvutsrq9876543210";
const item = { severity: 1, message: "';' expected.", line: 4, character: 2 };
const message = (uri: unknown, items: unknown = [item], key: unknown = KEY) => ({ type: EDITOR_DIAGNOSTICS, key, uri, items });
const uris = () => Object.keys(useDiagnosticsStore.getState().byUri);
const reset = () => useDiagnosticsStore.getState().clearAll();

test("WB23: only disk: uris reach the store, whatever the frame sends", () => {
  reset();
  const frame = Symbol("frame");
  const sent = [
    "disk://r1/src/main.ts", "disk://r1/a%20b/c.json", "file:///home/me/src/main.ts", "/Users/me/main.ts",
    "C:\\Users\\me\\main.ts", "disk:///home/me/main.ts", "disk://C:/main.ts", "disk://r1/../etc/passwd",
    "disk://r1/%2E%2E/x", "vscode-remote://ssh/home/me/x.ts", "file:///workspace/x.ts",
  ];
  for (const uri of sent) {
    const read = readEditorToApp(message(uri));
    if (read?.type === EDITOR_DIAGNOSTICS) reportFileDiagnostics(Symbol(uri), { key: read.key, uri: read.uri, items: read.items });
  }
  reportFileDiagnostics(frame, { key: OTHER, uri: "disk://r2/x.css", items: [item] });
  assert.deepEqual(uris().sort(), ["disk://r1/a%20b/c.json", "disk://r1/src/main.ts", "disk://r2/x.css"]);
  for (const uri of uris()) {
    assert.match(uri, /^disk:\/\/[A-Za-z0-9_-]+\//);
    assert.doesNotMatch(uri, /\/home\/|\/Users\/|file:|^[A-Za-z]:|\\/);
  }
  assert.deepEqual(useDiagnosticsStore.getState().byUri["disk://r2/x.css"], [{ uri: "disk://r2/x.css", ...item }]);
});

test("a rename moves the file's problems, and closing its frame clears them", () => {
  reset();
  const frame = Symbol("frame");
  reportFileDiagnostics(frame, { key: KEY, uri: "disk://r1/old.ts", items: [item] });
  reportFileDiagnostics(frame, { key: KEY, uri: "disk://r1/new.ts", items: [item] });
  assert.deepEqual(uris(), ["disk://r1/new.ts"]);
  dropFileDiagnostics(frame);
  assert.deepEqual(uris(), []);
});

test("a file open in two panes keeps its problems until both close", () => {
  reset();
  const left = Symbol("left");
  const right = Symbol("right");
  reportFileDiagnostics(left, { key: KEY, uri: "disk://r1/main.ts", items: [item] });
  reportFileDiagnostics(right, { key: KEY, uri: "disk://r1/main.ts", items: [item, item] });
  dropFileDiagnostics(right);
  assert.equal(useDiagnosticsStore.getState().byUri["disk://r1/main.ts"]?.length, 1);
  reportFileDiagnostics(left, { key: KEY, uri: "disk://r1/main.ts", items: [] });
  assert.deepEqual(uris(), []);
});

test("a problem opens its file's tab and asks it for the 1-based line", () => {
  reset();
  reportFileDiagnostics(Symbol("frame"), { key: KEY, uri: "disk://r1/src/a%20b.ts", items: [item], machine: "m1" });
  const target = fileProblemTarget("disk://r1/src/a%20b.ts");
  assert.deepEqual(target && { label: target.label, detail: target.detail }, { label: "a b.ts", detail: "src/a b.ts" });
  target?.open({ line: 4, character: 2 });
  const tab = collectPanes(useWorkspaceLayout.getState().root).flatMap((pane) => pane.tabs).find((open) => open.fileKey === KEY);
  assert.deepEqual(tab && { kind: tab.kind, title: tab.title, machine: tab.machine }, { kind: "machine-file", title: "a b.ts", machine: "m1" });
  assert.equal(takeFileReveal(OTHER), null);
  assert.deepEqual(takeFileReveal(KEY), { line: 5, col: 3 });
  assert.equal(takeFileReveal(KEY), null);
  assert.equal(fileProblemTarget("disk://r1/unknown.ts"), null);
  assert.equal(useIdeRevealBus.getState().pending, null);
});

test("WB48: a parked frame's kept problems are stored marked stale, and a fresh report clears the mark", () => {
  reset();
  const frame = Symbol("parked");
  reportFileDiagnostics(frame, { key: KEY, uri: "disk://r1/a.ts", items: [item], stale: true });
  assert.deepEqual(useDiagnosticsStore.getState().byUri["disk://r1/a.ts"], [{ uri: "disk://r1/a.ts", ...item, stale: true }]);
  reportFileDiagnostics(frame, { key: KEY, uri: "disk://r1/a.ts", items: [item] });
  assert.deepEqual(useDiagnosticsStore.getState().byUri["disk://r1/a.ts"], [{ uri: "disk://r1/a.ts", ...item }]);
  dropFileDiagnostics(frame);
});
