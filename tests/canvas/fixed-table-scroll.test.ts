/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   fixed-table-scroll.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 19:40:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 19:40:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { attachFixedScroll } from "../../src/shared/notion-database-sys/src/components/views/table/fixedTableScroll.ts";

type Listener = (event: unknown) => void;

/** A scroller of 1000 rows of 34px in a 600px viewport, and one pending frame. */
function harness() {
  const listeners = new Map<string, Listener>();
  const el = {
    scrollTop: 0,
    scrollLeft: 0,
    scrollHeight: 34_000,
    clientHeight: 600,
    addEventListener: (type: string, fn: Listener) => { listeners.set(type, fn); },
    removeEventListener: (type: string) => { listeners.delete(type); },
  };
  let pending: (() => void) | null = null;
  const scope = globalThis as Record<string, unknown>;
  scope.Element ??= class {};
  scope.requestAnimationFrame = (fn: () => void) => { pending = fn; return 1; };
  scope.cancelAnimationFrame = () => { pending = null; };
  const applied: number[] = [];
  const detach = attachFixedScroll(el as unknown as HTMLElement, { targetTop: 0, frame: 0, rowHeight: 34 }, top => { applied.push(top); });
  return {
    el,
    applied,
    detach,
    wheel: (deltaY: number) => listeners.get("wheel")?.({ deltaY, deltaX: 0, deltaMode: 0, target: null, preventDefault: () => {} }),
    frame: () => { const fn = pending; pending = null; fn?.(); },
    scrollTo: (top: number) => { el.scrollTop = top; listeners.get("scroll")?.({}); },
  };
}

const MAX_TOP = 34_000 - 600;

test("wheel deltas of one frame add up and stop at the end of the table", () => {
  const h = harness();
  h.wheel(300);
  h.wheel(300);
  h.frame();
  assert.equal(h.el.scrollTop, 600);
  h.wheel(1_000_000);
  h.frame();
  assert.equal(h.el.scrollTop, MAX_TOP);
  h.detach();
});

test("a scrollbar drag back to the position the wheel wrote last is windowed again", () => {
  const h = harness();
  h.wheel(1_000_000);
  h.frame();
  h.scrollTo(100);
  h.applied.length = 0;
  h.scrollTo(MAX_TOP);
  assert.deepEqual(h.applied, [MAX_TOP]);
  h.detach();
});

test("a wheel after a scrollbar drag starts from where the drag left the table", () => {
  const h = harness();
  h.wheel(500);
  h.frame();
  h.scrollTo(3_000);
  h.wheel(100);
  h.frame();
  assert.equal(h.el.scrollTop, 3_100);
  h.detach();
});
