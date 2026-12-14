// The Problems panel resolves each problem's file through one seam (ruling 2026-12-14 workbench,
// U2, WB18/WB19): a page uri opens the page, a disk: uri opens the file tab, a uri nobody owns
// still lists its problems, and the empty state says only open files are checked.
import assert from "node:assert/strict";
import test from "node:test";
import "./support/memory-local-storage.ts";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { defaultProblemTarget, pageProblemTarget, problemGroups } from "@/features/ide/model/problemTarget";
import { reportFileDiagnostics } from "@/features/machines/model/fileDiagnostics";
import { IdeProblemsPanel } from "@/features/ide/ui/IdeProblemsPanel";
import { useIdeRevealBus } from "@/features/ide/model/ideRevealBus";
import { usePageStore } from "@/store/usePageStore";

const render = (props: React.ComponentProps<typeof IdeProblemsPanel> = {}) =>
  renderToStaticMarkup(React.createElement(IdeProblemsPanel, props));

test("on the web the empty state makes no claim about the desktop's in-frame checks", () => {
  const html = render();
  assert.match(html, /No problems detected/);
  assert.doesNotMatch(html, /ESLint/);
});

test("on the desktop the empty state says only open files are checked, with no project tsc and no ESLint", () => {
  const shell = globalThis as { osionosDesktop?: unknown };
  shell.osionosDesktop = {};
  const html = render();
  delete shell.osionosDesktop;
  assert.match(html, /No problems detected/);
  assert.match(html, /open in a tab/);
  assert.match(html, /tsconfig/);
  assert.match(html, /ESLint/);
  assert.match(html, /imports/);
  assert.match(html, /TypeScript and JavaScript files are not checked yet/, "WB53: TS/JS report no Problems");
});

test("each group is labelled by the resolver it is given, in detail order", () => {
  const diag = { line: 2, character: 0, severity: 1, message: "boom" };
  const groups = problemGroups({ "x://any/b.ts": [diag], "x://any/a.ts": [diag], "x://any/empty.ts": [] }, (uri) => ({
    label: `L:${uri}`,
    detail: uri,
    open: () => {},
  }));
  assert.deepEqual(groups.map((group) => group.target.label), ["L:x://any/a.ts", "L:x://any/b.ts"]);
});

test("a uri nobody resolves keeps its problems listed under the raw uri", () => {
  const [group] = problemGroups({ "x://any/b.ts": [{ line: 0, character: 0, severity: 2, message: "lost" }] }, () => null);
  assert.deepEqual([group.target.label, group.target.detail, group.diags.length], ["b.ts", "x://any/b.ts", 1]);
});

test("the default resolver sends a disk: uri to its file tab and a workspace uri to its page", () => {
  const frame = Symbol("pane");
  reportFileDiagnostics(frame, { key: "k".repeat(20), uri: "disk://r1/src/a%20b.ts", items: [{ line: 0, character: 0, severity: 1, message: "x" }] });
  const file = defaultProblemTarget("disk://r1/src/a%20b.ts", new Map(), "ws");
  assert.deepEqual([file?.label, file?.detail], ["a b.ts", "src/a b.ts"]);

  const pages = new Map([["Notes/todo.md", { id: "p1", title: "todo" }]]);
  const page = defaultProblemTarget("file:///workspace/Notes/todo.md", pages, "ws");
  assert.deepEqual([page?.label, page?.detail], ["todo.md", "Notes/todo.md"]);
  assert.equal(defaultProblemTarget("file:///workspace/missing.md", pages, "ws"), null);
});

test("opening a page problem asks the reveal bus for the 1-based line, then opens the page", () => {
  const opened: string[] = [];
  const realOpen = usePageStore.getState().openPage;
  usePageStore.setState({ openPage: ((tab: { id: string }) => opened.push(tab.id)) as typeof realOpen });
  const pages = new Map([["a.md", { id: "p9", title: "a" }]]);
  pageProblemTarget("file:///workspace/a.md", pages, "ws")?.open({ line: 4, character: 1 });
  assert.deepEqual(opened, ["p9"]);
  const reveal = useIdeRevealBus.getState().consume("p9");
  assert.deepEqual([reveal?.line, reveal?.col], [5, 2]);
  usePageStore.setState({ openPage: realOpen });
});

test("WB48: a file whose problems were kept while its tab was parked is grouped as not re-checked", () => {
  const at = { line: 0, character: 0, severity: 1, message: "x" };
  const groups = problemGroups({ "x://any/parked.ts": [{ ...at, stale: true }], "x://any/shown.ts": [at] }, () => null);
  assert.deepEqual(groups.map((group) => [group.target.label, group.stale]), [["parked.ts", true], ["shown.ts", false]]);
});
