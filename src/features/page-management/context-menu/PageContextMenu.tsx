/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   PageContextMenu.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, Ellipsis } from "lucide-react";
import { POINTER_MENU, POINTER_ROW, usePointerMenu } from "@/shared/ui/molecules/ContextMenu";
import { menuKeyStep } from "@/shared/ui/molecules/contextMenuPlace";
import { useClickOutside } from "@/shared/ui";
import type { MenuActionCtx, PageMenuAction } from "./types";
import { actionsForTarget } from "./registry";
import { MENU_PANEL_CLASS, MENU_ROW_CLASS } from "../ui/menuChrome";

interface Props {
  x: number;
  y: number;
  ctx: MenuActionCtx;
  onClose: () => void;
}

type MenuRow = Omit<PageMenuAction, "id"> & { id: PageMenuAction["id"] | "more" };

const SHORTCUTS: Partial<Record<MenuRow["id"], string>> = { rename: "F2", delete: "Delete" };

function compactActions(actions: PageMenuAction[]): MenuRow[] {
  if (actions.length <= 12) return actions;
  const secondary = new Set(["copy-relative-path", "copy-remote-url", "export-diagram", "images-preview", "folder-history"]);
  const isSecondary = (action: PageMenuAction) => action.section === "vcs" || secondary.has(action.id);
  const submenu = actions.filter(isSecondary);
  if (!submenu.length) return actions;
  return [...actions.filter((item) => !isSecondary(item)), {
    id: "more", label: "More actions", section: "more", scope: "both", icon: Ellipsis, submenu, run: () => {},
  }];
}

/**
 * Right-click context menu for a sidebar page row. Positioned at the cursor,
 * renders the registry's actions (filtered file vs dir) into sections with
 * keyboard nav, submenu expansion, click-outside, and Escape close.
 */
export const PageContextMenu: React.FC<Props> = ({ x, y, ctx, onClose }) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null);
  const portalTarget = globalThis.document?.body ?? null;
  const roots = compactActions(actionsForTarget(ctx));
  const actions = roots.flatMap((item) => item.id === openSubmenu ? [item, ...(item.submenu ?? [])] : [item]);

  useClickOutside(menuRef, onClose, true);
  usePointerMenu(menuRef, { x, y });
  useEffect(() => { menuRef.current?.focus({ preventScroll: true }); }, []);

  // Keep the highlighted item in view when arrowing through an overflowing menu.
  useEffect(() => {
    menuRef.current
      ?.querySelector<HTMLElement>(`[data-action-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function runAction(action: MenuRow) {
    if (action.enabled && !action.enabled(ctx)) return;
    if (action.submenu?.length) {
      setOpenSubmenu((id) => (id === action.id ? null : action.id));
      return;
    }
    onClose();
    void action.run(ctx);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const step = menuKeyStep(e.key, activeIndex, actions.length);
    const action = actions[activeIndex];
    if (step !== null) {
      e.preventDefault();
      if (step === "close") onClose();
      else setActiveIndex(step);
    } else if (action && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      runAction(action);
    }
  }

  function renderItem(action: MenuRow, flatIndex: number) {
    const nested = !roots.includes(action);
    const separator = !nested && flatIndex > 0 && actions[flatIndex - 1]?.section !== action.section;
    const disabled = action.enabled ? !action.enabled(ctx) : false;
    const Icon = action.icon;
    const hasSubmenu = !!action.submenu?.length;
    const isSubOpen = openSubmenu === action.id;
    return (
      <React.Fragment key={nested ? `child-${action.id}` : action.id}>
        {separator && <div role="separator" className="my-1 h-px bg-[var(--osio-border-default)]" />}
        <button
          type="button"
          role="menuitem"
          data-action-index={flatIndex}
          disabled={disabled}
          data-tone={action.danger ? "danger" : undefined}
          aria-haspopup={hasSubmenu || undefined}
          aria-expanded={hasSubmenu ? isSubOpen : undefined}
          tabIndex={-1}
          className={`${MENU_ROW_CLASS} ${POINTER_ROW}`}
          style={{
            opacity: disabled ? 0.45 : undefined,
            background: flatIndex === activeIndex ? "var(--osio-bg-hover)" : undefined,
          }}
          onPointerMove={() => setActiveIndex(flatIndex)}
          onClick={(e) => { e.stopPropagation(); runAction(action); }}
        >
          {nested && <span className="w-3" />}
          {Icon ? <Icon size={14} className="shrink-0" /> : <span className="w-[14px] shrink-0" />}
          <span className="flex-1 truncate text-left">{action.label}</span>
          {SHORTCUTS[action.id] && <span aria-hidden className="ml-auto text-xs text-[var(--osio-fg-muted)]">{SHORTCUTS[action.id]}</span>}
          {hasSubmenu ? <ChevronRight size={12} className="shrink-0 opacity-60" /> : null}
        </button>
      </React.Fragment>
    );
  }

  if (!portalTarget) return null;

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      className={`fixed ${MENU_PANEL_CLASS} ${POINTER_MENU}`}
    >
      {actions.map(renderItem)}
    </div>,
    portalTarget,
  );
};
