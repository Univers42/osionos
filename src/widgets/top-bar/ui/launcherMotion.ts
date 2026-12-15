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
// An empty decorative shell shrinks back behind the still-focused input on clear.
// Caveat: an interrupted motion resumes from the live clip of the element it
// replaces, in that element's box. If the list height changed between close and
// reopen, the bottom edge of the resumed clip starts off by that difference.

import { prefersReducedMotion } from "@/entities/page/ui/coverMedia";
import { anchorBox } from "../model/launcherAnchor";

const SHELL = "osio-launcher-shell";
const GLASS_MIN_WIDTH = 480;
const EDGE = 8;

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

function px(element: HTMLElement, name: string, value: number): void {
  element.style.setProperty(name, `${value}px`);
}

function glassBox(rect: DOMRect): { left: number; width: number } {
  const width = Math.max(rect.width, Math.min(GLASS_MIN_WIDTH, window.innerWidth - 2 * EDGE));
  return { left: Math.max(EDGE, Math.min(rect.left, window.innerWidth - EDGE - width)), width };
}

function paintedBox(rect: DOMRect): { left: number; width: number } {
  const menu = document.querySelector('[aria-label="Application menu"]')?.getBoundingClientRect();
  return anchorBox({ field: rect, viewportWidth: window.innerWidth, leftBound: menu?.width ? menu.right : 0 });
}

// Both surfaces grow down from the same row, including when a narrow field needs a wider list.
export function openInPlace(panel: HTMLElement, field: HTMLElement, expanded: boolean): void {
  const rect = field.getBoundingClientRect();
  if (!rect.width) return;
  const glass = panel.hasAttribute("data-glass-popup");
  const box = glass ? glassBox(rect) : expanded ? paintedBox(rect) : rect;
  // Ctrl K and ⌘K take different widths. Keep the same truncation point on narrow bars.
  const label = !expanded && document.getElementById("osio-launcher-label");
  if (label) px(panel, "--pill-label-w", label.offsetWidth);
  px(panel, "--launcher-x", box.left);
  px(panel, "--launcher-y", rect.top);
  px(panel, "--launcher-w", box.width);
  px(panel, "--pill-x", rect.left);
  px(panel, "--pill-w", rect.width);
  px(panel, "--pill-h", rect.height);
  panel.dataset.anchored = "";
  panel.closest("[data-modal-overlay]")?.setAttribute("data-launcher-anchored", "");
  if (!expanded) return;
  const shell = document.querySelector<HTMLElement>(`.${SHELL}`);
  const clip = shell && getComputedStyle(shell).clipPath;
  if (clip && clip !== "none") panel.style.setProperty("--launcher-from", clip);
  else panel.style.removeProperty("--launcher-from");
  shell?.remove();
}

/** Called while the closing panel is still in the DOM: an inert shell takes its place and shrinks into the field. */
export function closeInPlace(): void {
  const panel = document.querySelector<HTMLElement>(".osio-launcher-panel[data-anchored]");
  if (!panel || prefersReducedMotion()) return;
  const box = panel.getBoundingClientRect();
  // The kit measures its surface throughout the morph, even after the list unmounts.
  if (panel.matches("[data-glass-popup]:not([data-glass-off])")) {
    px(panel, "--launcher-exit-height", box.height);
    return;
  }
  const shell = document.createElement("div");
  shell.className = SHELL;
  shell.setAttribute("aria-hidden", "true");
  shell.inert = true;
  const look = getComputedStyle(panel);
  const from = look.clipPath === "none" ? look.getPropertyValue("--launcher-full") : look.clipPath;
  const to = look.getPropertyValue("--launcher-field");
  Object.assign(shell.style, {
    left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
    background: look.background, border: look.border, borderRadius: look.borderRadius,
    boxShadow: look.boxShadow, backdropFilter: look.backdropFilter,
  });
  document.querySelector(`.${SHELL}`)?.remove();
  panel.closest("[data-modal-overlay]")?.before(shell);
  const duration = baseMs();
  const motion = play(shell, { clipPath: [from, to] }, duration);
  shell.animate({ opacity: [1, 1, 0] }, duration);
  motion.onfinish = () => shell.remove();
}
