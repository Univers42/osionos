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

// The centred launcher: one input over a ranked list, on the kit Modal (portal,
// aria-modal, Esc, backdrop close, focus trap). The shell is eager so the input
// exists in the frame ⌘K opens it; the list is the lazy chunk (LauncherBody).

import React, { useEffect, useRef } from "react";
import { Modal } from "@osionos/ui/primitives/Modal";
import type { PaletteCommand } from "../model/commands";
import { restoreFocus } from "../model/focusReturn";
import { usePalette } from "../model/usePalette";
import type { SettingsTable } from "../model/usePaletteResults";
import { LauncherBody } from "./LauncherBody";

export const Launcher: React.FC<{ commands: PaletteCommand[]; settings: SettingsTable }> = ({ commands, settings }) => {
  const open = usePalette((state) => state.open);
  const close = usePalette((state) => state.close);
  const inputRef = useRef<HTMLInputElement>(null);
  // Runs after the Modal's own restore (its cleanup runs first), so the element
  // focused before the open wins, caret included (LC5).
  useEffect(() => {
    if (!open) restoreFocus();
  }, [open]);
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
