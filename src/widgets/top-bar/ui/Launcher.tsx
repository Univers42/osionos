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
// The shell is eager so the input exists in the frame ⌘K opens it.

import React, { useEffect, useLayoutEffect, useRef } from "react";
import { Modal } from "@osionos/ui/primitives/Modal";
import type { PaletteCommand } from "../model/commands";
import { restoreFocus } from "../model/focusReturn";
import { usePalette } from "../model/usePalette";
import type { SettingsTable } from "../model/usePaletteResults";
import { LauncherBody } from "./LauncherBody";
import { closeInPlace, openInPlace } from "./launcherMotion";

const field = () => document.querySelector<HTMLElement>('[data-testid="launcher-trigger"]');

export const Launcher: React.FC<{ commands: PaletteCommand[]; settings: SettingsTable }> = ({ commands, settings }) => {
  const open = usePalette((state) => state.open);
  const close = usePalette((state) => state.close);
  const inputRef = useRef<HTMLInputElement>(null);
  // Runs after the Modal's own restore (its cleanup runs first), so the element
  // focused before the open wins, caret included (LC5).
  useEffect(() => {
    if (!open) restoreFocus();
  }, [open]);
  useLayoutEffect(() => {
    const panel = document.querySelector<HTMLElement>(".osio-launcher-panel");
    const trigger = field();
    if (open && panel && trigger) openInPlace(panel, trigger);
  }, [open]);
  // Fires inside close(), before React unmounts the panel, so the shell starts from its live clip.
  useEffect(() => usePalette.subscribe((state, prev) => {
    if (prev.open && !state.open) closeInPlace(field());
  }), []);
  return (
    <Modal
      open={open}
      onClose={close}
      title="Search"
      placement="top"
      panelClassName="max-w-[680px] osio-launcher-panel osio-launcher-in"
      initialFocusRef={inputRef as React.RefObject<HTMLElement>}
    >
      <LauncherBody commands={commands} settings={settings} inputRef={inputRef} />
    </Modal>
  );
};
