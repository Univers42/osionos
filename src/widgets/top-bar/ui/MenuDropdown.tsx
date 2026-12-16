/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   MenuDropdown.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/11/26 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/11/26 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { positionMenu } from "./menuViewportFit";
import { Check, ChevronRight } from "lucide-react";
import { cx } from "@osionos/ui/shared/classNames";
import { useGlassPresence } from "@osionos/ui/hooks/useGlassPresence";
import { isMacPlatform } from "@/features/ide/model/previewKeys";
import { acceleratorLabel } from "@/shared/lib/keyboard/acceleratorLabel";
import { isSubmenu, type MenuAction, type MenuItem, type MenuSubmenu } from "../model/menuTypes";

const isMac = typeof navigator !== "undefined" && isMacPlatform(navigator.userAgent);

export interface MenuDropdownProps {
  items: MenuItem[];
  onSelect: (item: MenuAction) => void;
  /** 0 = the top menu, 1 = a submenu. */
  level?: 0 | 1;
  /** The submenu currently open inside this panel. */
  subId?: string | null;
  onSub?: (id: string | null) => void;
  align?: "left" | "right";
  /** Cap the height and scroll (a long, data-driven list). */
  scroll?: boolean;
  /** Whether the menu is open: a top menu in the glass stays mounted while the glass takes it back. */
  open?: boolean;
  /** A top menu swells out of its trigger (the sibling `data-menu-trigger`) in the library's popup glass. */
  glass?: boolean;
}

// The glass brings rows in one after another; past the eighth they come in together (G4-12).
const STAGGER_CAP = 8;
const staggered = (index: number) => ({ "--glass-i": Math.min(index, STAGGER_CAP) }) as React.CSSProperties;

interface RowProps {
  item: MenuAction;
  withCheckSlot: boolean;
  onSelect: (item: MenuAction) => void;
  onHover: () => void;
  index: number;
}

// Rows and triggers follow a pointer that moves, never one the glass moves rows under: the
// browser sends pointerenter to a still pointer when a row slides beneath it, and that closed the
// submenu a key had just opened. pointermove is only sent when the pointer itself moves.
const ACCELERATOR = "pl-6 font-mono text-xs text-[var(--osio-fg-subtle)]";

/** A runnable row: `aria-disabled` rows stay focusable and never run; `checked` rows are checkboxes. */
const ActionRow: React.FC<RowProps> = ({ item, withCheckSlot, onSelect, onHover, index }) => {
  const disabled = item.disabled?.() ?? false;
  // The glass reveal counts menuitem and explicit glass items. Uncounted checkboxes stayed transparent.
  const checked = item.checked?.();
  return (
    <button
      type="button"
      role={checked === undefined ? "menuitem" : "menuitemcheckbox"}
      data-glass-item={checked === undefined ? undefined : ""}
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      title={disabled ? item.disabledReason : undefined}
      tabIndex={-1}
      data-menu-id={item.id}
      data-menu-label={item.label}
      onPointerMove={onHover}
      onClick={() => { if (!disabled) onSelect(item); }}
      style={staggered(index)}
      className={cx("osio-menu-item justify-between", disabled && "opacity-50")}
    >
      <span className="flex items-center gap-2">
        {withCheckSlot && <span className="inline-flex w-4 justify-center">{checked && <Check size={14} aria-hidden />}</span>}
        {item.label}
      </span>
      {item.accelerator && <span className={ACCELERATOR}>{acceleratorLabel(item.accelerator, isMac)}</span>}
    </button>
  );
};

interface SubmenuRowProps {
  item: MenuSubmenu;
  open: boolean;
  onSelect: (item: MenuAction) => void;
  onSub: (id: string | null) => void;
  index: number;
}

/** A row that opens a one-level panel to its right while `open`. A click only
 *  opens: the pointer that clicks has already opened it on enter, so a toggle
 *  shut it whenever the hover render committed before the click. */
const SubmenuRow: React.FC<SubmenuRowProps> = ({ item, open, onSelect, onSub, index }) => (
  <div className="relative" onPointerMove={() => onSub(item.id)}>
    <button
      type="button"
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={open}
      tabIndex={-1}
      data-menu-id={item.id}
      data-menu-label={item.label}
      onClick={() => onSub(item.id)}
      style={staggered(index)}
      className={cx("osio-menu-item justify-between", open && "bg-[var(--osio-bg-hover)]")}
    >
      <span>{item.label}</span>
      <ChevronRight size={14} aria-hidden className="text-[var(--osio-fg-subtle)]" />
    </button>
    {open && <MenuDropdown items={item.children} onSelect={onSelect} level={1} />}
  </div>
);

function useMenuPlacement(shown: boolean, level: 0 | 1, align: "left" | "right") {
  const ref = React.useRef<HTMLDivElement | null>(null);
  React.useLayoutEffect(() => {
    const panel = ref.current;
    const parent = panel?.parentElement;
    if (!shown || !panel || !parent) return;
    // The top layer lets a submenu escape a scrolling parent without breaking DOM key navigation.
    if (level === 1 && !panel.matches(":popover-open")) panel.showPopover();
    const update = () => positionMenu(panel, parent, level, align);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(parent);
    observer.observe(panel);
    window.addEventListener("resize", update);
    if (level === 1) window.addEventListener("scroll", update, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [shown, level, align]);
  return ref;
}

/** One menu panel (popover tier, token-styled); a submenu renders only while open. While a glass
 *  menu closes it is hidden from the keyboard and from assistive tech, and is not a menu: the
 *  menubar finds the one that is open (menuDom's level query) and never the one leaving. */
export const MenuDropdown: React.FC<MenuDropdownProps> = ({ items, onSelect, level = 0, subId = null, onSub, align = "left", scroll, open = true, glass = false }) => {
  const presence = useGlassPresence(open, glass && level === 0);
  const panelRef = useMenuPlacement(presence.shown, level, align);
  const withCheckSlot = items.some((item) => !isSubmenu(item) && item.checked !== undefined);
  const closeSub = (): void => onSub?.(null);
  if (!presence.shown) return null;
  const { closing, glassy } = presence;
  return (
    <div
      ref={(node) => {
        panelRef.current = node;
        presence.bind(node, node?.parentElement?.querySelector<HTMLElement>("[data-menu-trigger]") ?? null);
      }}
      popover={level === 1 ? "manual" : undefined}
      role={closing ? undefined : "menu"}
      aria-hidden={closing || undefined}
      inert={closing || undefined}
      data-menu-level={closing ? undefined : level}
      data-glass-popup={glassy ? "" : undefined}
      data-open={glassy && open ? "" : undefined}
      data-ending-style={glassy && closing ? "" : undefined}
      className={cx(
        "osio-surface-overlay z-[var(--osio-z-popover)] w-max min-w-[210px] max-w-[calc(100vw-16px)] flex-col",
        level === 0 ? "absolute flex" : "fixed inset-auto m-0 open:flex",
        scroll && "max-h-72",
        closing && "pointer-events-none",
      )}
    >
      {presence.glass}
      <div
        data-menu-rows=""
        className="overflow-y-auto overscroll-contain"
        onFocus={({ currentTarget, target }) => {
          if (currentTarget.scrollHeight > currentTarget.clientHeight) target.scrollIntoView({ block: "nearest" });
        }}
      >
        {items.map((item, index) => (
          <React.Fragment key={item.id}>
            {isSubmenu(item)
              ? <SubmenuRow item={item} open={subId === item.id} onSelect={onSelect} onSub={(id) => onSub?.(id)} index={index} />
              : <ActionRow item={item} withCheckSlot={withCheckSlot} onSelect={onSelect} onHover={closeSub} index={index} />}
            {item.separatorAfter && <div className="osio-menu-separator" aria-hidden />}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
