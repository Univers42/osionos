// When the desktop's file frame may change a file (groot ADR 0099, LF31). The app's page cannot
// script this frame, but it can frame it unseen and move the keyboard's focus into it, so typing
// and saving count only after a real pointer press inside the frame while the browser itself says
// the frame is drawn unobscured, and stop counting when the frame loses that.
// Caveat: "unobscured" is IntersectionObserver v2's `isVisible`, which also reads false under an
// ancestor with opacity, a filter or a rotation; a pane styled that way stays read-only, and a
// browser without v2 never arms at all. Failing closed is the point. A frame showing less than
// MIN_WIDTH x MIN_HEIGHT of the editor counts as unseen too: a sliver placed under the pointer
// would otherwise arm on a press the person meant for something else.
import React from "react";

export type ArmState = { armed: boolean; visible: boolean };

export type ArmEvent =
  | { type: "pointerdown"; trusted: boolean }
  | { type: "blur" }
  | { type: "hidden" }
  /** `null`: the browser has no v2 visibility to report. */
  | { type: "visibility"; visible: boolean | null };

export const UNARMED: ArmState = { armed: false, visible: false };

export function nextArm(state: ArmState, event: ArmEvent): ArmState {
  if (event.type === "pointerdown") return event.trusted && state.visible ? { armed: true, visible: true } : state;
  if (event.type === "visibility") return event.visible === true ? { ...state, visible: true } : UNARMED;
  return { armed: false, visible: state.visible };
}

const MIN_WIDTH = 160;
const MIN_HEIGHT = 80;

export type VisibilityEntry = { isVisible?: boolean; isIntersecting: boolean; intersectionRect: { width: number; height: number } };

/** What one observer entry says: true only when v2 reports enough of the target drawn unobscured. */
export function visibilityOf(entry: VisibilityEntry): boolean | null {
  if (typeof entry.isVisible !== "boolean") return null;
  const { width, height } = entry.intersectionRect;
  return entry.isIntersecting && entry.isVisible && width >= MIN_WIDTH && height >= MIN_HEIGHT;
}

export interface ArmDeps {
  target: Element;
  view: Pick<Window, "addEventListener" | "removeEventListener">;
  page: Pick<Document, "addEventListener" | "removeEventListener" | "visibilityState">;
  observe(target: Element, onEntry: (entry: VisibilityEntry) => void): () => void;
  onChange(armed: boolean): void;
  /** Each change of the frame being drawn unobscured, armed or not. */
  onVisible?(visible: boolean): void;
  /** The page turned hidden; a blur is not reported here (MW86). */
  onHidden?(): void;
}

export type VisibilityListener = { setVisible(visible: boolean): void; pageHidden(): void };

/** Follows the frame's own events; the answer stops following. */
export function watchArm({ target, view, page, observe, onChange, onVisible, onHidden }: ArmDeps): () => void {
  let state = UNARMED;
  const feed = (event: ArmEvent) => {
    const next = nextArm(state, event);
    const changed = next.armed !== state.armed;
    const seen = next.visible !== state.visible;
    state = next;
    if (changed) onChange(state.armed);
    if (seen) onVisible?.(state.visible);
  };
  const onPointer = (event: Event) => feed({ type: "pointerdown", trusted: event.isTrusted });
  const onBlur = () => feed({ type: "blur" });
  const onVisibility = () => {
    if (page.visibilityState !== "hidden") return;
    feed({ type: "hidden" });
    onHidden?.();
  };
  view.addEventListener("pointerdown", onPointer, true);
  view.addEventListener("blur", onBlur);
  page.addEventListener("visibilitychange", onVisibility);
  const unobserve = observe(target, (entry) => feed({ type: "visibility", visible: visibilityOf(entry) }));
  return () => {
    view.removeEventListener("pointerdown", onPointer, true);
    view.removeEventListener("blur", onBlur);
    page.removeEventListener("visibilitychange", onVisibility);
    unobserve();
  };
}

/** The browser's v2 observer on `target`: `delay` is v2's own floor for an occlusion check. */
export function observeVisibility(target: Element, onEntry: (entry: VisibilityEntry) => void): () => void {
  const options = { threshold: [0, 0.25, 0.5, 0.75, 1], trackVisibility: true, delay: 100 } as IntersectionObserverInit;
  const observer = new IntersectionObserver((entries) => { for (const entry of entries) onEntry(entry as VisibilityEntry); }, options);
  observer.observe(target);
  return () => observer.disconnect();
}

/** Whether this frame may change its file now; always true where no gate applies (the node's own page),
 *  where `seen` is told the frame is visible too. `seen` is a dependency of the watch: pass a stable one. */
export function useArmGate(gated: boolean, targetRef: React.RefObject<Element | null>, seen?: VisibilityListener): boolean {
  const [armed, setArmed] = React.useState(!gated);
  React.useEffect(() => {
    const target = targetRef.current;
    if (!gated) seen?.setVisible(true);
    if (!gated || !target) return undefined;
    return watchArm({ target, view: window, page: document, observe: observeVisibility, onChange: setArmed, onVisible: seen?.setVisible, onHidden: seen?.pageHidden });
  }, [gated, targetRef, seen]);
  return armed;
}
