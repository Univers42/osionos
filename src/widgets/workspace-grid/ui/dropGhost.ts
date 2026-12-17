/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   dropGhost.ts                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 01:30:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 01:30:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The card a drop on a pane's edge showed (PaneDropOverlay) travels into the pane the drop made and
// fades, so the preview visibly becomes the result. The card is copied into <body>, outside every
// pane's containment; the pane itself is never moved, scaled or clipped: it only fades in
// (tab-drag.css, data-pane-enter="drop"). Removed when its motion ends or is cancelled, and by a
// backstop timer in case neither happens.
// Caveat: the backstop is twice the slow duration plus 100 ms from the drop. A drop whose page
// mount holds the main thread longer than that removes the copy before it lands: it vanishes
// rather than travels, and nothing is left behind.

import { prefersReducedMotion } from "@/entities/page/ui/coverMedia";
import { motionMs, motionToken } from "@/shared/lib/dom/motionTokens";

export interface DropGhost {
  /** Sends the copy to the pane with this id once the drop has laid it out; no id drops it. */
  flyTo: (paneId: string | undefined) => void;
}

function travel(from: DOMRect, to: DOMRect): string {
  return `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`;
}

/** Copies the card where it is painted; null when there is nothing to copy or motion is reduced. */
export function liftDropGhost(card: HTMLElement | null): DropGhost | null {
  if (!card || prefersReducedMotion()) return null;
  const from = card.getBoundingClientRect();
  if (!from.width || !from.height) return null;
  const ghost = document.createElement("div");
  ghost.className = "osio-drop-ghost";
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  Object.assign(ghost.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.append(ghost);
  const duration = motionMs("--osio-dur-slow", 260);
  let removed = false;
  const remove = () => {
    if (removed) return;
    removed = true;
    clearTimeout(backstop);
    ghost.remove();
  };
  const backstop = setTimeout(remove, duration * 2 + 100);
  return {
    flyTo(paneId) {
      if (!paneId) return remove();
      // The drop's React update is committed by the next frame; the pane is measured, never computed.
      requestAnimationFrame(() => {
        const to = document.querySelector(`[data-osio-pane="${CSS.escape(paneId)}"]`)?.getBoundingClientRect();
        if (removed || !to?.width || !to.height) return remove();
        const easing = motionToken("--osio-ease-spring") || "ease-out";
        const motion = ghost.animate(
          [{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.5 }, { transform: travel(from, to), opacity: 0 }],
          { duration, easing },
        );
        motion.onfinish = remove;
        motion.oncancel = remove;
      });
    },
  };
}
