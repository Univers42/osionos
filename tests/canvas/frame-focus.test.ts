// asap #284: when the app hands focus back to a files frame, the frame focuses what it shows. A file's
// editor takes it through the reveal slot; with no editor focused, a folder tree's current row does.
import assert from "node:assert/strict";
import test from "node:test";

import { focusShownView } from "../../src/editor-client/frameFocus.ts";
import { onReveal } from "../../src/editor-client/fileReveal.ts";

type Row = { focused: FocusOptions[]; focus(options: FocusOptions): void };

function row(): Row {
  return { focused: [], focus(options) { this.focused.push(options); } };
}

function scope(active: unknown, body: unknown, treeRow: Row | null, asked: string[]) {
  return {
    activeElement: active,
    body,
    querySelector: (selector: string) => {
      asked.push(selector);
      return treeRow;
    },
  } as unknown as Pick<Document, "activeElement" | "body" | "querySelector">;
}

test("with nothing focused, the folder tree's current row takes focus without scrolling", () => {
  const body = {};
  const treeRow = row();
  const asked: string[] = [];
  focusShownView(scope(body, body, treeRow, asked));
  assert.deepEqual(asked, ['[role="tree"] [tabindex="0"]']);
  assert.deepEqual(treeRow.focused, [{ preventScroll: true }]);
});

test("an editor that took focus through the reveal slot keeps it: the tree is not asked", () => {
  const body = {};
  const editorSurface = {};
  const treeRow = row();
  const asked: string[] = [];
  let woke = 0;
  const stop = onReveal(() => { woke += 1; });
  focusShownView(scope(editorSurface, body, treeRow, asked));
  stop();
  assert.equal(woke, 1);
  assert.deepEqual(asked, []);
  assert.deepEqual(treeRow.focused, []);
});

test("a frame showing neither an editor nor a tree does nothing", () => {
  const asked: string[] = [];
  focusShownView(scope(null, {}, null, asked));
  assert.equal(asked.length, 1);
});
