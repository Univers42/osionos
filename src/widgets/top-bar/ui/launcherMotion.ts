/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherMotion.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The in-place launcher (ADR 0012): the panel is pinned over the top-bar field
// and revealed by a clip-path that grows from the field's rect, so the field
// widens from its centre and the list drops beneath it with no per-frame layout.
// The real dialog still unmounts on close (focus, Esc and the key buffer are the
// kit Modal's, untouched); an empty decorative shell shrinks back into the field.
// Caveat: an interrupted motion resumes from the live clip of the element it
// replaces, in that element's box. If the list height changed between close and
// reopen, the bottom edge of the resumed clip starts off by that difference.

import { prefersReducedMotion } from "@/entities/page/ui/coverMedia";
import { anchorBox } from "../model/launcherAnchor";

const SHELL = "osio-launcher-shell";
// The library Select's gap between trigger and list (its sideOffset is 12 on a 48 px trigger).
const GLASS_GAP = 10;
const GLASS_MIN_WIDTH = 480;
const EDGE = 8;
const SHADOW_ROOM = 48;
const FADE_MS = 120;

function cssToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function baseMs(): number {
  return parseFloat(cssToken("--osio-dur-base")) || 180;
}

function play(element: HTMLElement, frames: Keyframe[] | PropertyIndexedKeyframes, duration: number): Animation {
  const easing = cssToken("--osio-spring-smooth") || "ease-out";
  try {
    return element.animate(frames, { duration, easing });
  } catch {
    return element.animate(frames, { duration, easing: "ease-out" });
  }
}

function radius(element: Element): number {
  return parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
}

// The bottom edge is measured from the top: the list mounts after this frame, and an inset from
// the bottom would then reveal its whole height at once.
function fieldClip(field: Element, box: DOMRect): string {
  const rect = field.getBoundingClientRect();
  const bottom = `calc(100% - ${rect.bottom - box.top}px)`;
  return `inset(${rect.top - box.top}px ${box.right - rect.right}px ${bottom} ${rect.left - box.left}px round ${radius(field)}px)`;
}

function fullClip(panel: Element): string {
  return `inset(-${SHADOW_ROOM}px round ${radius(panel) + SHADOW_ROOM}px)`;
}

function liveClip(element: Element | null, fallback: string): string {
  const clip = element ? getComputedStyle(element).clipPath : "none";
  return clip && clip !== "none" ? clip : fallback;
}

function px(element: HTMLElement, name: string, value: number): void {
  element.style.setProperty(name, `${value}px`);
}

/** Glass: the input row lies on the pill and the list hangs under it, as wide as the pill or a readable minimum. */
function placeUnder(panel: HTMLElement, rect: DOMRect): void {
  const width = Math.max(rect.width, Math.min(GLASS_MIN_WIDTH, window.innerWidth - 2 * EDGE));
  px(panel, "--launcher-x", Math.max(EDGE, Math.min(rect.left, window.innerWidth - EDGE - width)));
  px(panel, "--launcher-y", rect.bottom + GLASS_GAP);
  px(panel, "--launcher-w", width);
  px(panel, "--pill-x", rect.left);
  px(panel, "--pill-y", rect.top);
  px(panel, "--pill-w", rect.width);
  px(panel, "--pill-h", rect.height);
}

/** The pill's own label steps aside while the panel is in the page, its close included (launcher.css). */
function markPillUntilGone(panel: HTMLElement, field: HTMLElement): void {
  if (field.dataset.launcherOpen !== undefined) return;
  field.dataset.launcherOpen = "";
  // The Modal portals into <body>, so the panel leaves with one of body's children.
  const gone = new MutationObserver(() => {
    if (panel.isConnected) return;
    delete field.dataset.launcherOpen;
    gone.disconnect();
  });
  gone.observe(document.body, { childList: true });
}

/** Pins the open panel over the field and grows it out of it (or hangs it under the field's glass, `glass`); false leaves the centred fallback. */
export function openInPlace(panel: HTMLElement, field: HTMLElement, glass = false): boolean {
  const rect = field.getBoundingClientRect();
  if (rect.width === 0) return false;
  if (glass) {
    placeUnder(panel, rect);
    markPillUntilGone(panel, field);
    panel.dataset.anchored = "";
    if (panel.parentElement) panel.parentElement.dataset.launcherAnchored = "";
    return true;
  }
  const menubar = document.querySelector('[aria-label="Application menu"]')?.getBoundingClientRect();
  const box = anchorBox({ field: rect, viewportWidth: window.innerWidth, leftBound: menubar?.width ? menubar.right : 0 });
  panel.style.setProperty("--launcher-x", `${box.left}px`);
  panel.style.setProperty("--launcher-y", `${box.top}px`);
  panel.style.setProperty("--launcher-w", `${box.width}px`);
  panel.dataset.anchored = "";
  if (panel.parentElement) panel.parentElement.dataset.launcherAnchored = "";
  const shell = document.querySelector<HTMLElement>(`.${SHELL}`);
  const from = liveClip(shell, fieldClip(field, panel.getBoundingClientRect()));
  shell?.remove();
  if (prefersReducedMotion()) {
    panel.querySelector<HTMLElement>("[data-launcher-list]")?.animate({ opacity: [0, 1] }, FADE_MS);
  } else {
    play(panel, { clipPath: [from, fullClip(panel)] }, baseMs());
  }
  return true;
}

/** Called while the closing panel is still in the DOM: an inert shell takes its place and shrinks into the field. */
export function closeInPlace(field: Element | null): void {
  const panel = document.querySelector<HTMLElement>(".osio-launcher-panel[data-anchored]");
  if (!panel || !field) return;
  const box = panel.getBoundingClientRect();
  const shell = document.createElement("div");
  shell.className = SHELL;
  shell.setAttribute("aria-hidden", "true");
  shell.inert = true;
  const look = getComputedStyle(panel);
  Object.assign(shell.style, {
    left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
    background: look.background, border: look.border, borderRadius: look.borderRadius,
    boxShadow: look.boxShadow, backdropFilter: look.backdropFilter,
  });
  document.querySelector(`.${SHELL}`)?.remove();
  document.body.append(shell);
  const reduced = prefersReducedMotion();
  const motion = reduced
    ? shell.animate({ opacity: [1, 0] }, FADE_MS)
    : play(shell, { clipPath: [liveClip(panel, fullClip(panel)), fieldClip(field, box)] }, baseMs());
  if (!reduced) shell.animate({ opacity: [1, 1, 0] }, baseMs());
  motion.onfinish = () => shell.remove();
}
