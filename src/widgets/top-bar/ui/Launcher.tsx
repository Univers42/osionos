/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   Launcher.tsx                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The dialog owns focus from the first ⌘K, even while only the field is visible.
// Its input stays mounted across expansion and retraction so the caret never moves.

import React, { useContext, useEffect, useLayoutEffect, useRef } from "react";
import { GlassPopupSlot } from "@osionos/ui/atoms/glassPopupSlot";
import { Modal } from "@osionos/ui/primitives/Modal";
import type { PaletteCommand } from "../model/commands";
import { restoreFocus } from "../model/focusReturn";
import { launcherExpanded, usePalette } from "../model/usePalette";
import type { SettingsTable } from "../model/usePaletteResults";
import { LauncherBody } from "./LauncherBody";
import { closeInPlace, openInPlace } from "./launcherMotion";

// Zen hides the entire header. Keep the unanchored dialog available there.
const field = () => document.querySelector<HTMLElement>('[data-osio-shell]:not([data-zen="1"]) [data-testid="launcher-trigger"]');
// The owner asked for the search bar itself to expand, not a second body under it (2026-12-15):
// the pill's glass morphs into the panel, on a key too (P10).
const EXPAND_MOTION = { opening: "morph", keys: "play" } as const;

export const Launcher: React.FC<{ commands: PaletteCommand[]; settings: SettingsTable }> = ({ commands, settings }) => {
  const open = usePalette((state) => state.open);
  const expanded = usePalette(launcherExpanded);
  const close = usePalette((state) => state.close);
  const inputRef = useRef<HTMLInputElement>(null);
  const glassAnchor = useContext(GlassPopupSlot) ? field() : null;
  // Runs after the Modal's own restore (its cleanup runs first), so the element
  // focused before the open wins, caret included (LC5).
  useEffect(() => {
    if (!open) restoreFocus();
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    const panel = inputRef.current?.closest<HTMLElement>(".osio-launcher-panel");
    const trigger = glassAnchor ?? field();
    if (panel && trigger) openInPlace(panel, trigger, expanded);
  }, [expanded, glassAnchor, open]);
  // Capture the live panel before clearing the query removes the rows that give it height.
  useEffect(() => usePalette.subscribe((state, prev) => {
    if (launcherExpanded(prev) && !launcherExpanded(state)) closeInPlace();
  }), []);
  return (
    <Modal
      open={open}
      collapsed={open && !expanded}
      onClose={close}
      title="Search"
      placement="top"
      surfaceClassName="osio-surface-overlay"
      panelClassName="max-w-[680px] osio-launcher-panel osio-launcher-in"
      glassAnchor={glassAnchor}
      glassMotion={EXPAND_MOTION}
      initialFocusRef={inputRef as React.RefObject<HTMLElement>}
    >
      <LauncherBody commands={commands} settings={settings} inputRef={inputRef} />
    </Modal>
  );
};
