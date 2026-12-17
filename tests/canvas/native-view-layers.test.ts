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

// `matches`: the selector part a layer answers to (a dialog's role); a layer without one answers to
// every query, as all of them did before the focus-taker check.
type FakeLayer = { insideSlot?: boolean; matches?: string; contains: (other: unknown) => boolean; getBoundingClientRect: () => ViewRect };
const layer = (rect: () => ViewRect, place: "over" | "around" | "inside" = "over", matches?: string): FakeLayer => ({
  insideSlot: place === "inside",
  matches,
  contains: (other) => place === "around" && other !== null,
  getBoundingClientRect: rect,
});
type FakeFocus = { matches: (selector: string) => boolean } | null;
type FakePortals = { add: (node: PortalNode) => void; setRootHoldsSlot: (held: boolean) => void; watch: (send: (rect: ViewRect | null) => void) => () => void };

// The same node stand-ins as terminal-view-callers.test.ts: the watcher runs against a fake
// document whose layers answer with rects, and frames are flushed by hand.
function withFakeDom(
  run: (ctx: { sent: unknown[]; layers: FakeLayer[]; remeasure: () => void; stepFrame: () => void; setSlotRect: (r: ViewRect) => void; focus: (active: FakeFocus) => void; portals: FakePortals }) => void,
  strict = false,
) {
  const sent: unknown[] = [];
  const frames: Array<(time: number) => void> = [];
  const observers: Array<() => void> = [];
  const layers: FakeLayer[] = [];
  let currentSlot = SLOT;
  const slot = { contains: (other: unknown) => other === slot || (other as FakeLayer | null)?.insideSlot === true, getBoundingClientRect: () => currentSlot };
  const saved = ["document", "window", "requestAnimationFrame", "cancelAnimationFrame", "ResizeObserver", "MutationObserver"].map((name) => [name, Reflect.get(globalThis, name)] as const);
  const listeners = new Map<string, Set<(event?: unknown) => void>>();
  const bodyChildren: PortalNode[] = [];
  let rootHoldsSlot = true;
  const root = { contains: (other: unknown) => rootHoldsSlot && other === slot };
  const fakeDocument: { activeElement: FakeFocus } & Record<string, unknown> = {
    activeElement: null,
    body: { children: bodyChildren },
    getElementById: (id: string) => (id === "root" ? root : null),
    elementFromPoint: () => slot,
    querySelectorAll: (selector: string) => layers.filter((one) => one.matches === undefined || selector.includes(one.matches)),
  };
  Reflect.set(globalThis, "document", fakeDocument);
  Reflect.set(globalThis, "window", {
    addEventListener: (name: string, run: (event?: unknown) => void) => listeners.set(name, (listeners.get(name) ?? new Set()).add(run)),
    removeEventListener: (name: string, run: (event?: unknown) => void) => listeners.get(name)?.delete(run),
  });
  Reflect.set(globalThis, "requestAnimationFrame", (cb: (time: number) => void) => frames.push(cb));
  Reflect.set(globalThis, "cancelAnimationFrame", () => undefined);
  Reflect.set(globalThis, "ResizeObserver", class { observe() {} disconnect() {} });
  Reflect.set(globalThis, "MutationObserver", class {
    readonly run: () => void;
    constructor(run: () => void) { this.run = run; }
    observe() { observers.push(this.run); }
    disconnect() {}
  });
  // Every callback of one real frame gets the same timestamp.
  let frameTime = 0;
  const stepFrame = () => { frameTime += 16; for (const cb of frames.splice(0)) cb(frameTime); };
  const remeasure = () => { for (const fire of observers) fire(); stepFrame(); };
  try {
    const stop = watchNativeViewSlot(slot as unknown as HTMLElement, (rect) => sent.push(rect), undefined, { strict });
    remeasure();
    // A focus move fires focusin as the focus changes, before any frame (no stepFrame here).
    // One focus move is one event object, handed to every listener.
    const focus = (active: FakeFocus) => { fakeDocument.activeElement = active; const event = {}; for (const fire of listeners.get("focusin") ?? []) fire(event); };
    const portals: FakePortals = {
      add: (node) => { bodyChildren.push(node); },
      setRootHoldsSlot: (held) => { rootHoldsSlot = held; },
      watch: (send) => watchNativeViewSlot(slot as unknown as HTMLElement, send, undefined, { strict }),
    };
    run({ sent, layers, remeasure, stepFrame, setSlotRect: (r) => { currentSlot = r; }, focus, portals });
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

// PP7(d): a program holds the keyboard once the owner clicks it, so before an ASAP dialog, prompt,
// launcher or secret field takes the focus, every program pane hides, wherever it sits.
const AWAY: ViewRect = { x: 900, y: 0, width: 200, height: 80 };
const NONE: ViewRect = { x: 0, y: 0, width: 0, height: 0 };

for (const taker of ['[role="dialog"]', '[role="alertdialog"]', '[aria-modal="true"]', ".osio-launcher-panel"]) {
  test(`PP7(d): an open ${taker} hides a program pane it does not overlap, and the pane comes back when it closes`, () => withFakeDom(({ sent, layers, stepFrame }) => {
    let open = true;
    layers.push(layer(() => (open ? AWAY : NONE), "over", taker));
    stepFrame();
    assert.equal(sent.at(-1), null, `${taker} away from the slot left the program pane shown`);
    open = false;
    stepFrame();
    assert.deepEqual(sent.at(-1), SLOT, "the pane did not come back when it closed");
  }, true));
}

test("PP7(d): a dialog the pane sits in is its frame, not a focus taker", () => withFakeDom(({ sent, layers, stepFrame }) => {
  layers.push(layer(() => ({ x: 0, y: 0, width: 2000, height: 2000 }), "around", '[role="dialog"]'));
  stepFrame();
  assert.deepEqual(sent.at(-1), SLOT);
}, true));

test("PP7(d): a secret field taking the focus hides a program pane at once, before the next frame", () => withFakeDom(({ sent, focus, stepFrame }) => {
  const field = { matches: (selector: string) => selector.includes('input[type="password"]') };
  focus(field);
  assert.equal(sent.at(-1), null, "the pane waited for a frame, or ignored the secret field");
  focus({ matches: () => false });
  stepFrame();
  assert.deepEqual(sent.at(-1), SLOT, "the pane did not come back when the focus left the secret field");
}, true));

test("a web view keeps the overlap rule: a dialog away from its slot leaves it shown", () => withFakeDom(({ sent, layers, remeasure }) => {
  layers.push(layer(() => AWAY, "over", '[role="dialog"]'));
  remeasure();
  assert.deepEqual(sent.at(-1), SLOT);
}));

// PP9: per-frame strict measuring, no DOM change or event needed.
test("PP9: a 1 px sliver crossing the slot hides a program pane within one frame", () => withFakeDom(({ sent, layers, stepFrame }) => {
  layers.push(layer(() => ({ x: 300, y: 0, width: 1, height: 1000 }), "over", '[role="tooltip"]'));
  stepFrame();
  assert.equal(sent.at(-1), null);
}, true));

test("PP9: a menu moved over the slot by a style change alone hides a program pane within one frame", () => withFakeDom(({ sent, layers, stepFrame }) => {
  let rect: ViewRect = { x: 600, y: 120, width: 120, height: 200 };
  layers.push(layer(() => rect, "over", '[role="menu"]'));
  stepFrame();
  assert.deepEqual(sent.at(-1), SLOT);
  rect = { ...rect, x: 480 };
  stepFrame();
  assert.equal(sent.at(-1), null);
}, true));

// S10 MD15: on macOS the program is its own window over the slot, so the slot's null is what hides
// it (main hides on a null rect, test/mac-dock.test.js); a box covering the slot must send it, and
// its close must send the slot back.
test("MD15: a box covering a program pane sends null at once and the slot back when it closes", () => withFakeDom(({ sent, layers, stepFrame }) => {
  assert.deepEqual(sent, [SLOT]);
  let open = true;
  layers.push(layer(() => (open ? { x: 0, y: 0, width: 1200, height: 900 } : { x: 0, y: 0, width: 0, height: 0 }), "over", "[data-covers-native-views]"));
  stepFrame();
  assert.equal(sent.at(-1), null, "the covered program stayed shown");
  open = false;
  stepFrame();
  assert.deepEqual(sent.at(-1), SLOT, "the program did not come back when the box closed");
}, true));

// F5: the portal walk visits every node portalled outside #root (a long menu is hundreds), once
// per pane per frame; measured 2.6 ms p95 per frame for four panes over a 500-node menu
// (tests/e2e/functional/nativeViewSlotCost.spec.mjs). Panes under #root see the same portals.
function countingPortal(rect: ViewRect): { node: PortalNode; reads: () => number } {
  let reads = 0;
  const node: PortalNode = { contains: () => false, getBoundingClientRect: () => { reads += 1; return rect; } };
  return { node, reads: () => reads };
}

test("F5: program panes under #root walk the page's portals once per frame and once per focus move, not once each", () => withFakeDom(({ stepFrame, focus, portals }) => {
  const portal = countingPortal(AWAY);
  portals.add(portal.node);
  const others = [0, 1, 2].map(() => portals.watch(() => undefined));
  stepFrame();
  const beforeFrame = portal.reads();
  stepFrame();
  assert.equal(portal.reads() - beforeFrame, 1, "each of the four panes walked the portals itself in one frame");
  const beforeFocus = portal.reads();
  focus({ matches: () => false });
  assert.equal(portal.reads() - beforeFocus, 1, "each of the four panes walked the portals itself for one focus move");
  for (const stop of others) stop();
}, true));

test("F5: a shared walk still hides every pane a portal covers, and the next frame sees the portal gone", () => withFakeDom(({ sent, stepFrame, portals }) => {
  let over = true;
  portals.add({ contains: () => false, getBoundingClientRect: () => (over ? { x: 300, y: 0, width: 1, height: 1000 } : NONE) });
  const second: Array<ViewRect | null> = [];
  const stop = portals.watch((rect) => second.push(rect));
  stepFrame();
  assert.equal(sent.at(-1), null, "the first pane missed the portal over it");
  assert.equal(second.at(-1), null, "the second pane missed the portal the first one walked");
  over = false;
  stepFrame();
  assert.deepEqual([sent.at(-1), second.at(-1)], [SLOT, SLOT], "a walk from an earlier frame was reused");
  stop();
}, true));

test("F5: a pane outside #root walks the portals itself, since a portal may hold it", () => withFakeDom(({ stepFrame, portals }) => {
  portals.setRootHoldsSlot(false);
  const portal = countingPortal(AWAY);
  portals.add(portal.node);
  const other = portals.watch(() => undefined);
  stepFrame();
  const before = portal.reads();
  stepFrame();
  assert.equal(portal.reads() - before, 2);
  other();
}, true));
