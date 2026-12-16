/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   return-focus.test.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";

import { FOCUS_RETURNED, returnFocus } from "../../src/shared/lib/dom/returnFocus.ts";
import { forgetRememberedFrame, rememberedEditable, rememberEditableFocus, restoreRememberedFrame } from "../../src/widgets/top-bar/model/menus/editableFocus.ts";

class FakeElement extends EventTarget {
  tagName: string;
  isConnected = true;
  calls: Array<FocusOptions | undefined | string> = [];

  constructor(tagName: string) {
    super();
    this.tagName = tagName;
  }

  focus(options?: FocusOptions): void {
    this.calls.push(options);
  }

  override dispatchEvent(event: Event): boolean {
    this.calls.push(event.type);
    return true;
  }
}

test("an iframe receives one focus handoff after it is focused without scrolling", () => {
  const frame = new FakeElement("IFRAME");
  returnFocus(frame as unknown as HTMLElement);
  assert.deepEqual(frame.calls, [{ preventScroll: true }, FOCUS_RETURNED]);
});

test("ordinary elements get focus without a frame event", () => {
  for (const tag of ["DIV", "INPUT"]) {
    const element = new FakeElement(tag);
    returnFocus(element as unknown as HTMLElement);
    assert.deepEqual(element.calls, [{ preventScroll: true }]);
  }
});

class FakeInput extends FakeElement {
  closest(): this { return this; }
}

function stubMenuElements(t: TestContext): void {
  Object.assign(globalThis, { HTMLElement: FakeElement, HTMLInputElement: FakeInput });
  t.after(() => {
    rememberEditableFocus(null);
    Reflect.deleteProperty(globalThis, "HTMLElement");
    Reflect.deleteProperty(globalThis, "HTMLInputElement");
  });
}

test("the menubar restores a frame once without enabling Edit rows", (t) => {
  stubMenuElements(t);
  const frame = new FakeElement("IFRAME");
  rememberEditableFocus(frame);
  assert.equal(rememberedEditable(), null);
  assert.equal(restoreRememberedFrame(), true);
  assert.equal(restoreRememberedFrame(), false);
  assert.deepEqual(frame.calls, [{ preventScroll: true }, FOCUS_RETURNED]);
});

test("the menubar forgets a frame removed before focus returns", (t) => {
  stubMenuElements(t);
  const frame = new FakeElement("IFRAME");
  rememberEditableFocus(frame);
  frame.isConnected = false;
  assert.equal(restoreRememberedFrame(), false);
  frame.isConnected = true;
  assert.equal(restoreRememberedFrame(), false);
  assert.deepEqual(frame.calls, []);
});

test("remembering an input clears the previously focused frame", (t) => {
  stubMenuElements(t);
  const frame = new FakeElement("IFRAME");
  const input = new FakeInput("INPUT");
  rememberEditableFocus(frame);
  rememberEditableFocus(input);
  assert.equal(rememberedEditable()?.element, input);
  assert.equal(restoreRememberedFrame(), false);
  assert.deepEqual(frame.calls, []);
});

test("focus entering the menu from nowhere forgets the frame, so Escape goes to the trigger", (t) => {
  stubMenuElements(t);
  const frame = new FakeElement("IFRAME");
  rememberEditableFocus(frame);
  forgetRememberedFrame();
  assert.equal(restoreRememberedFrame(), false);
  assert.deepEqual(frame.calls, []);
});
