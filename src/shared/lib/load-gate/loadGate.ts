/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   loadGate.ts                                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A door that lets a fixed number of loads run at once and keeps the rest in line, first come
// first served. Used for frames drawn many to a screen (ruling apps-os AO61), where starting
// them all together would open a burst of connections and repaint the page under the pointer.

export interface LoadGate {
  /** Asks for a turn. `start` runs now if there is room, else when a turn frees. The returned
   *  function gives the turn back, or leaves the line; calling it twice does nothing. */
  enter(start: () => void): () => void;
}

/** Every step is O(1): the line is a Set, which keeps arrival order and deletes in place. */
export function createLoadGate(limit: number): LoadGate {
  const room = Math.max(1, Math.floor(limit));
  const waiting = new Set<() => void>();
  let running = 0;

  const admitNext = () => {
    const next = waiting.values().next();
    if (next.done) return;
    waiting.delete(next.value);
    next.value();
  };

  return {
    enter(start) {
      let state: "waiting" | "running" | "gone" = "waiting";
      const run = () => {
        state = "running";
        running += 1;
        start();
      };
      if (running < room) run();
      else waiting.add(run);
      return () => {
        const was = state;
        state = "gone";
        if (was === "waiting") waiting.delete(run);
        if (was !== "running") return;
        running -= 1;
        admitNext();
      };
    },
  };
}
