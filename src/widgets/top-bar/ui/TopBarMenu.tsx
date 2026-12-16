/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   TopBarMenu.tsx                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/11/26 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/11/26 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useEffect, useRef, type RefObject } from "react";
import { cx } from "@osionos/ui/shared/classNames";
import type { MenuAction, MenuGroup } from "../model/menuTypes";
import { MenuDropdown } from "./MenuDropdown";
import { useFocusReturn } from "./useFocusReturn";
import { useMenuNavigation } from "./useMenuNavigation";

interface TopBarMenuProps {
  groups: MenuGroup[];
}

/**
 * Alt or F10 focuses the bar, the way a desktop menu bar takes the keyboard.
 * Alt alone is read on its RELEASE: any other key during the hold makes it a
 * chord (Alt+Arrow is Go back), whose release must not steal focus back.
 */
function useMenuBarFocusKeys(barRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    let altAlone = false;
    const focusBar = (): void => {
      barRef.current?.querySelector<HTMLElement>("[data-menu-trigger]")?.focus();
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "F10" && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        focusBar();
        return;
      }
      altAlone = event.key === "Alt";
    };
    const onKeyUp = (event: KeyboardEvent): void => {
      // Any non-Alt release ends a chord (Alt+Arrow is Go back): the dispatcher
      // stopImmediatePropagation's the chord's keydown, so the release is the
      // reliable signal that another key was involved.
      if (event.key !== "Alt") {
        altAlone = false;
        return;
      }
      const alone = altAlone;
      altAlone = false;
      if (alone) {
        event.preventDefault();
        focusBar();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("keyup", onKeyUp);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("keyup", onKeyUp);
    };
  }, [barRef]);
}

/**
 * WAI-ARIA menubar: click opens, hovering switches while open, arrows rove real
 * focus, Escape closes one level and returns focus. Only the open menu is a
 * `role=menu` (plus one submenu): one leaving in the glass stays in the DOM,
 * hidden and inert, until the glass is back in its trigger (glass kit 4, K4-2).
 */
export const TopBarMenu: React.FC<TopBarMenuProps> = ({ groups }) => {
  const barRef = useRef<HTMLElement>(null);
  const ids = groups.map((group) => group.id);
  const focusReturn = useFocusReturn(barRef);
  const nav = useMenuNavigation(barRef, ids, focusReturn.escapeBack);
  useMenuBarFocusKeys(barRef);
  const rovingId = nav.openId ?? ids[0];

  function handleSelect(item: MenuAction): void {
    nav.close();
    focusReturn.activate(item);
  }

  return (
    <nav
      ref={barRef}
      className="flex items-center"
      aria-label="Application menu"
      aria-keyshortcuts={nav.keyshortcuts}
      onKeyDown={nav.onKeyDown}
      {...focusReturn.captureProps}
    >
      {groups.map((group) => (
        <div key={group.id} className="relative">
          <button
            type="button"
            data-menu-trigger
            aria-haspopup="menu"
            aria-expanded={nav.openId === group.id}
            tabIndex={rovingId === group.id ? 0 : -1}
            onClick={() => nav.toggle(group.id)}
            onPointerMove={() => nav.hover(group.id)}
            className={cx(
              "rounded-xs px-2 py-1 text-sm text-[var(--osio-fg-muted)] transition-colors hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-accent)]",
              nav.openId === group.id && "bg-[var(--osio-bg-hover)] text-[var(--osio-fg-default)]",
            )}
          >
            {group.label}
          </button>
          <MenuDropdown open={nav.openId === group.id} glass items={group.items} onSelect={handleSelect} subId={nav.openId === group.id ? nav.subId : null} onSub={nav.setSub} />
        </div>
      ))}
    </nav>
  );
};
