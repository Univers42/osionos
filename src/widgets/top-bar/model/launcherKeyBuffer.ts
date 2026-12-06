/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherKeyBuffer.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// Keys the launcher list owns (Tab = Quick AI / section jump, Enter, arrows, Home/End)
// that arrive before its lazy chunk has mounted. LC2: none is lost or misrouted. They are
// swallowed at the eager input, then replayed in order, one per call, against the live
// input value: the list's handler reads the render's rows and active index, so the next
// key must wait for the render the previous one caused.
// Caveat: bounded at MAX_PENDING; a key beyond it is dropped (a burst that long is not typing).

import type React from "react";

export type LauncherKey = Pick<React.KeyboardEvent<HTMLInputElement>, "key" | "shiftKey" | "ctrlKey" | "metaKey" | "altKey" | "preventDefault"> & {
  currentTarget: { value: string };
};
export type LauncherKeyHandler = (event: LauncherKey) => void;

const LIST_KEYS = new Set(["Tab", "Enter", "ArrowUp", "ArrowDown", "Home", "End"]);
const MAX_PENDING = 16;

export function isListKey(event: Pick<LauncherKey, "key" | "ctrlKey" | "metaKey" | "altKey">): boolean {
  return LIST_KEYS.has(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey;
}

export interface LauncherKeyBuffer {
  size: () => number;
  push: (event: Pick<LauncherKey, "key" | "shiftKey">) => void;
  /** Replays the oldest key if a handler and an input exist; returns the keys still waiting. */
  replayOne: (handler: LauncherKeyHandler | null, input: { value: string } | null) => number;
  /** replayOne, then again after each macrotask (the render the key caused) while a handler stays mounted. */
  drain: (handler: { current: LauncherKeyHandler | null }, input: { current: { value: string } | null }) => void;
  clear: () => void;
}

export function createKeyBuffer(): LauncherKeyBuffer {
  const pending: Array<{ key: string; shiftKey: boolean }> = [];
  const buffer: LauncherKeyBuffer = {
    size: () => pending.length,
    push: (event) => { if (pending.length < MAX_PENDING) pending.push({ key: event.key, shiftKey: event.shiftKey }); },
    replayOne: (handler, input) => {
      const press = handler && input ? pending.shift() : undefined;
      if (press && handler && input) handler({ ...press, ctrlKey: false, metaKey: false, altKey: false, preventDefault: () => undefined, currentTarget: input });
      return pending.length;
    },
    drain: (handler, input) => {
      const left = buffer.replayOne(handler.current, input.current);
      if (left > 0 && handler.current) setTimeout(() => buffer.drain(handler, input), 0);
    },
    clear: () => { pending.length = 0; },
  };
  return buffer;
}
