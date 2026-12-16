/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useMenuNavigation.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/11/26 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/11/26 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { resolveMenuKey, type MenuKeyAction } from "../model/menuKeys";
import { focusEdgeRow, panelAt, panelRows, readKeyState, ROW_SELECTOR, TRIGGER_SELECTOR, triggersOf } from "./menuDom";

interface PendingFocus {
  level: 0 | 1;
  edge: "first" | "last";
}

/** A press held on a trigger. A plain click keeps the round-1 timing (the menu opens on the
 *  click, so the editable focus is captured intact); a drag opens the menu on its first move and
 *  a release on a row runs that row (macOS menu drag-select). */
interface TriggerPress {
  pointerId: number;
  id: string;
  trigger: HTMLElement;
  dragOpened: boolean;
  x: number;
  y: number;
}

// Caveat: a press that moves less than this reads as a click, not a drag; a shaky hand on a
// plain click could open the menu a frame early, which the click then keeps open anyway.
const DRAG_THRESHOLD_PX = 3;

export interface MenuNavigation {
  openId: string | null;
  subId: string | null;
  /** Click on a trigger: open it, or close it when it is the open one. */
  toggle: (id: string) => void;
  /** Pointer over a trigger: switch to it and move focus there, but only while some menu is already open. */
  hover: (id: string) => void;
  setSub: (id: string | null) => void;
  close: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  /** Spread on the container: the document-level Escape binding yields to a menu that lists the key. */
  keyshortcuts: string | undefined;
}

/**
 * Open/submenu state plus the WAI-ARIA menubar keyboard for the triggers and
 * rows inside `containerRef`. Roving focus is real DOM focus. Escape stops at
 * the menu's own handler, and the automations dispatcher (a capture listener on
 * document) yields to it through `keyshortcuts`.
 */
export function useMenuNavigation(
  containerRef: RefObject<HTMLElement | null>,
  ids: readonly string[],
  /** Escape gives focus here first (the file the menu was opened from); false falls back to the trigger. */
  escapeBack?: () => boolean,
): MenuNavigation {
  const [openId, setOpenId] = useState<string | null>(null);
  const [subId, setSub] = useState<string | null>(null);
  const [tick, bump] = useReducer((count: number) => count + 1, 0);
  const pending = useRef<PendingFocus | null>(null);
  const press = useRef<TriggerPress | null>(null);
  // A drag-release runs a row and closes the menu; the browser then fires that press's click on
  // the common ancestor (often the trigger, the row being gone), which must not reopen it.
  const swallowClick = useRef(false);
  const idsRef = useRef(ids);
  useEffect(() => {
    idsRef.current = ids;
  }, [ids]);

  const open = useCallback((id: string | null, focus: PendingFocus | null = null) => {
    pending.current = focus;
    setOpenId(id);
    setSub(null);
    bump();
  }, []);

  useLayoutEffect(() => {
    const want = pending.current;
    pending.current = null;
    if (want && containerRef.current) focusEdgeRow(containerRef.current, want.level, want.edge);
  }, [tick, containerRef]);

  useEffect(() => {
    if (!openId) return undefined;
    const onPointerDown = (event: PointerEvent): void => {
      if (!containerRef.current?.contains(event.target as Node)) open(null);
    };
    // Capture: page content (blocks, the canvas) stops pointerdown propagation, so a bubble
    // listener never hears a press on it and the menu would stay open (owner report 2026-12-15).
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [openId, open, containerRef]);

  // Track a press held on a trigger; a drag (the pointer moves while held) opens the menu so the
  // pointer can release on a row. A plain click is left to the trigger's own click handler, which
  // keeps the editable-focus capture the Edit rows read intact.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      swallowClick.current = false;
      // The glass popup's gate hands a synthetic press back on release; only a real one counts.
      if (!event.isTrusted || event.button !== 0 || !(event.target instanceof Element)) return;
      const box = containerRef.current;
      if (!box) return;
      const trigger = event.target.closest<HTMLElement>(TRIGGER_SELECTOR);
      if (!trigger || !box.contains(trigger)) {
        press.current = null;
        return;
      }
      const id = idsRef.current[triggersOf(box).indexOf(trigger)];
      if (id === undefined) return;
      press.current = { pointerId: event.pointerId, id, trigger, dragOpened: false, x: event.clientX, y: event.clientY };
    };
    const onPointerMove = (event: PointerEvent): void => {
      const held = press.current;
      if (!held || held.dragOpened || event.pointerId !== held.pointerId) return;
      if (Math.hypot(event.clientX - held.x, event.clientY - held.y) < DRAG_THRESHOLD_PX) return;
      held.dragOpened = true;
      open(held.id);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointermove", onPointerMove, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointermove", onPointerMove, true);
    };
  }, [open, containerRef]);

  // The drag-select release: the browser fires its click on the common ancestor of press and
  // release, so neither the trigger nor the row hears it — the release runs the row here.
  useEffect(() => {
    const onPointerUp = (event: PointerEvent): void => {
      const held = press.current;
      if (!held || event.pointerId !== held.pointerId || !(event.target instanceof Element)) return;
      // Released on the trigger: the click that follows keeps or toggles the menu.
      if (held.trigger.contains(event.target)) return;
      press.current = null;
      const box = containerRef.current;
      const row = event.target.closest<HTMLElement>("[data-menu-id]");
      if (!box || !row || !box.contains(row) || !row.closest('[role="menu"]')) return;
      if (row.getAttribute("aria-disabled") === "true" || row.hasAttribute("aria-haspopup")) return;
      swallowClick.current = true;
      row.click();
    };
    const cancel = (): void => {
      press.current = null;
    };
    document.addEventListener("pointerup", onPointerUp, true);
    document.addEventListener("pointercancel", cancel, true);
    return () => {
      document.removeEventListener("pointerup", onPointerUp, true);
      document.removeEventListener("pointercancel", cancel, true);
    };
  }, [containerRef]);

  const perform = useCallback((action: MenuKeyAction, event: KeyboardEvent<HTMLElement>): void => {
    const box = containerRef.current;
    if (!box) return;
    const triggers = triggersOf(box);
    switch (action.type) {
      case "focusTrigger": triggers[action.index]?.focus(); break;
      case "openMenu":
        open(ids[action.index], action.row === "none" ? null : { level: 0, edge: action.row });
        if (action.row === "none") triggers[action.index]?.focus();
        break;
      case "focusRow": {
        const panel = (event.target as Element).closest<HTMLElement>('[role="menu"]');
        (panel ? panelRows(panel) : [])[action.index]?.focus({ preventScroll: true });
        break;
      }
      case "openSub": {
        const row = (event.target as Element).closest<HTMLElement>(ROW_SELECTOR);
        pending.current = { level: 1, edge: "first" };
        setSub(row?.dataset.menuId ?? null);
        bump();
        break;
      }
      case "closeSub":
        panelRows(panelAt(box, 0) ?? box).find((row) => row.getAttribute("aria-expanded") === "true")?.focus({ preventScroll: true });
        setSub(null);
        break;
      case "close":
        if (action.focus === "trigger" && !escapeBack?.()) triggers[ids.indexOf(openId ?? "")]?.focus();
        open(null);
        break;
      case "activate": (event.target as Element).closest<HTMLElement>(ROW_SELECTOR)?.click(); break;
      case "none": break;
    }
  }, [containerRef, ids, open, openId, escapeBack]);

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>): void => {
    const box = containerRef.current;
    if (!box || event.ctrlKey || event.metaKey || event.altKey) return;
    const state = readKeyState(box, event.target);
    if (!state) return;
    const action = resolveMenuKey(event.key, state);
    if (action.type === "none") return;
    if (!(action.type === "close" && action.focus === "none")) event.preventDefault();
    event.stopPropagation();
    perform(action, event);
  }, [containerRef, perform]);

  return {
    openId,
    subId,
    toggle: (id) => {
      const held = press.current;
      press.current = null;
      // The drag-release already ran a row and closed the menu; this click is its retargeted tail.
      if (swallowClick.current) {
        swallowClick.current = false;
        return;
      }
      // A drag opened this menu; the click on the title is its tail, not a second toggle.
      if (held?.dragOpened && held.id === id) return;
      open(openId === id ? null : id);
    },
    hover: (id) => {
      if (!openId || openId === id) return;
      open(id);
      triggersOf(containerRef.current ?? document.body)[ids.indexOf(id)]?.focus({ preventScroll: true });
    },
    setSub,
    close: () => open(null),
    onKeyDown,
    keyshortcuts: openId ? "Escape" : undefined,
  };
}
