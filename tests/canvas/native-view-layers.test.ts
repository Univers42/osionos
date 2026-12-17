/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   native-view-layers.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// The owner's Mac (0.6.81): the keyboard chose a panel's options but a real mouse click went to
// the native terminal view laid over the slot. The nine sample points miss a panel that overlaps
// the slot between them, so the open floating layers' rects must hide the view on any overlap of
// at least a pixel, and bring it back once they close.

import assert from "node:assert/strict";
import test from "node:test";

import { portalLayerRects, samePlacement, slotPlacement, watchNativeViewSlot, type ParentLike, type PortalNode, type ViewRect } from "../../src/shared/lib/dom/nativeViewSlot.ts";

const SLOT: ViewRect = { x: 100, y: 100, width: 400, height: 300 };
const owns = () => true;

test("with no open layer the slot keeps its place", () => {
  assert.deepEqual(slotPlacement(SLOT, owns), SLOT);
  assert.deepEqual(slotPlacement(SLOT, owns, []), SLOT);
});

test("a layer over a corner hides the view even though every sample point is the slot's", () => {
  // 2 px into the bottom-right corner: the corner sample sits 4 px in, so sampling sees nothing.
  assert.equal(slotPlacement(SLOT, owns, [{ x: 498, y: 398, width: 40, height: 40 }]), null);
});

test("a layer that only touches an edge, overlaps under a pixel, or sits elsewhere keeps the view", () => {
  assert.deepEqual(slotPlacement(SLOT, owns, [{ x: 500, y: 100, width: 40, height: 40 }]), SLOT);
  assert.deepEqual(slotPlacement(SLOT, owns, [{ x: 499.5, y: 399.5, width: 40, height: 40 }]), SLOT);
  assert.deepEqual(slotPlacement(SLOT, owns, [{ x: 0, y: 0, width: 50, height: 50 }]), SLOT);
});

test("a pixel of overlap on both axes is enough; on one axis alone it is not", () => {
  assert.equal(slotPlacement(SLOT, owns, [{ x: 499, y: 399, width: 2, height: 2 }]), null);
  assert.deepEqual(slotPlacement(SLOT, owns, [{ x: 499, y: 0, width: 2, height: 50 }]), SLOT);
});

test("an empty slot stays hidden whatever the layers say", () => {
  assert.equal(slotPlacement({ ...SLOT, width: 0 }, owns, []), null);
  assert.equal(slotPlacement({ ...SLOT, height: 0 }, owns, [{ x: 0, y: 0, width: 1, height: 1 }]), null);
});

type FakeLayer = { insideSlot?: boolean; contains: (other: unknown) => boolean; getBoundingClientRect: () => ViewRect };
const layer = (rect: () => ViewRect, place: "over" | "around" | "inside" = "over"): FakeLayer => ({
  insideSlot: place === "inside",
  contains: (other) => place === "around" && other !== null,
  getBoundingClientRect: rect,
});

// The same node stand-ins as terminal-view-callers.test.ts: the watcher runs against a fake
// document whose layers answer with rects, and frames are flushed by hand.
function withFakeDom(
  run: (ctx: { sent: unknown[]; layers: FakeLayer[]; remeasure: () => void; stepFrame: () => void; setSlotRect: (r: ViewRect) => void }) => void,
  strict = false,
) {
  const sent: unknown[] = [];
  const frames: Array<() => void> = [];
  const observers: Array<() => void> = [];
  const layers: FakeLayer[] = [];
  let currentSlot = SLOT;
  const slot = { contains: (other: unknown) => other === slot || (other as FakeLayer | null)?.insideSlot === true, getBoundingClientRect: () => currentSlot };
  const saved = ["document", "window", "requestAnimationFrame", "cancelAnimationFrame", "ResizeObserver", "MutationObserver"].map((name) => [name, Reflect.get(globalThis, name)] as const);
  Reflect.set(globalThis, "document", { body: { children: [] }, elementFromPoint: () => slot, querySelectorAll: () => layers });
  Reflect.set(globalThis, "window", { addEventListener: () => undefined, removeEventListener: () => undefined });
  Reflect.set(globalThis, "requestAnimationFrame", (cb: () => void) => frames.push(cb));
  Reflect.set(globalThis, "cancelAnimationFrame", () => undefined);
  Reflect.set(globalThis, "ResizeObserver", class { observe() {} disconnect() {} });
  Reflect.set(globalThis, "MutationObserver", class {
    readonly run: () => void;
    constructor(run: () => void) { this.run = run; }
    observe() { observers.push(this.run); }
    disconnect() {}
  });
  const stepFrame = () => { for (const cb of frames.splice(0)) cb(); };
  const remeasure = () => { for (const fire of observers) fire(); stepFrame(); };
  try {
    const stop = watchNativeViewSlot(slot as unknown as HTMLElement, (rect) => sent.push(rect), undefined, { strict });
    remeasure();
    run({ sent, layers, remeasure, stepFrame, setSlotRect: (r) => { currentSlot = r; } });
    stop();
  } finally {
    for (const [name, value] of saved) Reflect.set(globalThis, name, value);
  }
}

test("the watcher hides the view for a dropdown over a corner and brings it back when it closes", () => withFakeDom(({ sent, layers, remeasure }) => {
  assert.deepEqual(sent, [SLOT]);
  let open = true;
  layers.push(layer(() => (open ? { x: 498, y: 398, width: 40, height: 40 } : { x: 0, y: 0, width: 0, height: 0 })));
  remeasure();
  assert.deepEqual(sent.at(-1), null, "the corner overlap was not seen");
  open = false;
  remeasure();
  assert.deepEqual(sent.at(-1), SLOT, "the view did not come back when the layer closed");
}));

test("a layer inside the slot, or one the slot sits in, is not an overlay", () => withFakeDom(({ sent, layers, remeasure }) => {
  layers.push(layer(() => ({ x: 150, y: 150, width: 100, height: 100 }), "inside"));
  layers.push(layer(() => ({ x: 0, y: 0, width: 2000, height: 2000 }), "around"));
  remeasure();
  assert.deepEqual(sent.at(-1), SLOT);
}));

function portalNode(rect: ViewRect, opts: { id?: string; children?: PortalNode[]; insideSlot?: boolean } = {}): PortalNode & { insideSlot?: boolean } {
  return {
    id: opts.id,
    insideSlot: opts.insideSlot,
    children: opts.children,
    contains: (other) => other === null ? false : (opts.children?.some((c) => c === other || c.contains(other)) ?? false),
    getBoundingClientRect: () => rect,
  };
}

test("portalLayerRects: 1 px sliver hides, edge touch does not, zero-size container with 1 px child hides, inside-slot ignored", () => {
  const slot = { contains: (other: unknown) => other === slot || (other as { insideSlot?: boolean } | null)?.insideSlot === true };
  const root = portalNode({ x: 0, y: 0, width: 1000, height: 1000 }, { id: "root" });
  const sliver = portalNode({ x: 200, y: 50, width: 1, height: 200 });
  const edgeTouch = portalNode({ x: 500, y: 100, width: 20, height: 20 });
  const zeroContainer = portalNode({ x: 0, y: 0, width: 0, height: 0 }, { children: [portalNode({ x: 250, y: 150, width: 1, height: 10 })] });
  const inside = portalNode({ x: 120, y: 120, width: 50, height: 50 }, { insideSlot: true });

  const body = (children: PortalNode[]): ParentLike => ({ children });
  assert.equal(slotPlacement(SLOT, owns, portalLayerRects(body([root, sliver]), slot)), null);
  assert.deepEqual(slotPlacement(SLOT, owns, portalLayerRects(body([root, edgeTouch]), slot)), SLOT);
  assert.equal(slotPlacement(SLOT, owns, portalLayerRects(body([root, zeroContainer]), slot)), null);
  assert.deepEqual(slotPlacement(SLOT, owns, portalLayerRects(body([root, inside]), slot)), SLOT);
});

test("samePlacement compares rects by value and handles null", () => {
  assert.equal(samePlacement(null, null), true);
  assert.equal(samePlacement(SLOT, null), false);
  assert.equal(samePlacement(null, SLOT), false);
  assert.equal(samePlacement(SLOT, { ...SLOT }), true);
  assert.equal(samePlacement(SLOT, { ...SLOT, x: SLOT.x + 1 }), false);
});

test("strict watcher sends once for identical frames and again when the rect changes", () => withFakeDom(({ sent, stepFrame, setSlotRect }) => {
  assert.deepEqual(sent, [SLOT]);
  stepFrame();
  stepFrame();
  assert.equal(sent.length, 1, "identical frames must not re-send");
  const moved = { ...SLOT, x: 120 };
  setSlotRect(moved);
  stepFrame();
  assert.deepEqual(sent, [SLOT, moved]);
}, true));
