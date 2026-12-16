// asap #298: an imperative focus (a new line, an arrow crossing) looks for its block in the pane the
// person acts in. The focused element's pane decides first: pressing a button leaves the selection
// where it was, so a selection still in a background tab kept mounted must not scope the lookup.
import assert from "node:assert/strict";
import test from "node:test";

import { actingPaneRoot } from "../../src/features/block-editor/model/blockDomFocus.ts";

type Pane = { readonly name: string };
const PANE = ".osionos-page";
const pane = (name: string): Pane => ({ name });
const elementIn = (owner: Pane | null) => ({ closest: (selector: string) => (selector === PANE ? owner : null) });
const textIn = (owner: Pane | null) => ({ parentElement: elementIn(owner) });
const page = { name: "document" };
const root = (focused: unknown, anchor: unknown) => actingPaneRoot(focused as Element, anchor as Node, page as unknown as ParentNode);

test("the focused element's pane decides over a selection left in a background tab", () => {
  const shown = pane("second new page");
  const background = pane("first new page, kept mounted");
  assert.equal(root(elementIn(shown), textIn(background)), shown);
});

test("with the focus outside any pane, as in a menu drawn in a portal, the selection's pane decides", () => {
  const editing = pane("page being edited");
  assert.equal(root(elementIn(null), textIn(editing)), editing);
  assert.equal(root(null, textIn(editing)), editing);
});

test("an element anchor resolves through itself, a text anchor through its parent", () => {
  const editing = pane("page being edited");
  assert.equal(root(null, elementIn(editing)), editing);
  assert.equal(root(null, textIn(editing)), editing);
});

test("with neither the focus nor the selection in a pane, the lookup covers the document", () => {
  assert.equal(root(null, null), page);
  assert.equal(root(elementIn(null), textIn(null)), page);
});
