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

// The launcher: one input over a ranked list, on the kit Modal (portal,
// aria-modal, Esc, outside-click close, focus trap). On desktop it opens in place:
// the top-bar field grows and the list drops beneath it (launcherMotion, ADR 0012).
// With the library's glass it is the library's Select: you type in the pill itself and the
// list swells out under it, held by a neck (ADR 0013).
// The shell is eager so the input exists in the frame ⌘K opens it.

import React, { useContext, useEffect, useLayoutEffect, useRef } from "react";
import { GlassPopupSlot } from "@osionos/ui/atoms/glassPopupSlot";
import { Modal } from "@osionos/ui/primitives/Modal";
import type { PaletteCommand } from "../model/commands";
import { restoreFocus } from "../model/focusReturn";
import { usePalette } from "../model/usePalette";
import type { SettingsTable } from "../model/usePaletteResults";
import { LauncherBody } from "./LauncherBody";
import { closeInPlace, openInPlace } from "./launcherMotion";

const field = () => document.querySelector<HTMLElement>('[data-testid="launcher-trigger"]');
// The owner asked for the search bar itself to expand, not a second body under it (2026-12-15):
// the pill's glass morphs into the panel, on a key too (P10).
const EXPAND_MOTION = { opening: "morph", keys: "play" } as const;

export const Launcher: React.FC<{ commands: PaletteCommand[]; settings: SettingsTable }> = ({ commands, settings }) => {
  const open = usePalette((state) => state.open);
  const close = usePalette((state) => state.close);
  const inputRef = useRef<HTMLInputElement>(null);
  // Glass kit 4, K4-1b: where the app gives the library's popup glass, the list swells out of
  // the pill and goes back into it, on a key too (ADR 0012's clip and closing shell step aside).
  // A pill with no box (the phone shell, G4-16) keeps the clip.
  const glassOffered = useContext(GlassPopupSlot) !== null;
  const pill = glassOffered ? field() : null;
  const glassAnchor = pill && pill.getBoundingClientRect().width > 0 ? pill : null;
  const glassy = glassAnchor !== null;
  // Runs after the Modal's own restore (its cleanup runs first), so the element
  // focused before the open wins, caret included (LC5).
  useEffect(() => {
    if (!open) restoreFocus();
  }, [open]);
  useLayoutEffect(() => {
    const panel = document.querySelector<HTMLElement>(".osio-launcher-panel");
    const trigger = field();
    if (open && panel && trigger) openInPlace(panel, trigger, glassy);
  }, [glassy, open]);
  // Fires inside close(), before React unmounts the panel, so the shell starts from its live clip.
  useEffect(() => usePalette.subscribe((state, prev) => {
    if (prev.open && !state.open && !document.querySelector(".osio-launcher-panel[data-glass-popup]")) closeInPlace(field());
  }), []);
  return (
    <Modal
      open={open}
      onClose={close}
      title="Search"
      placement="top"
      panelClassName={`max-w-[680px] osio-launcher-panel${glassy ? "" : " osio-launcher-in"}`}
      glassAnchor={glassAnchor}
      glassMotion={EXPAND_MOTION}
      initialFocusRef={inputRef as React.RefObject<HTMLElement>}
    >
      <LauncherBody commands={commands} settings={settings} inputRef={inputRef} />
    </Modal>
  );
};
