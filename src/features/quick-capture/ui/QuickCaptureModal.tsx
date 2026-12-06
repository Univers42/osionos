/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   QuickCaptureModal.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/07/12 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useRef } from "react";
import { Modal } from "@osionos/ui/primitives/Modal";
import { useQuickCapture } from "../model/useQuickCapture";
import { QuickCaptureForm } from "./QuickCaptureForm";

/** Append a thought to today's daily note without leaving the current page. */
export const QuickCaptureModal: React.FC = () => {
  const open = useQuickCapture((s) => s.open);
  const setOpen = useQuickCapture((s) => s.setOpen);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const close = () => setOpen(false);

  // The form is mounted only while open (the Modal renders null when closed), so its text
  // and busy state reset on every open, as the old explicit reset did.
  return (
    <Modal open={open} onClose={close} title="Quick capture" description="Append a note to today's daily note." size="sm" initialFocusRef={textareaRef as React.RefObject<HTMLElement>}>
      <QuickCaptureForm onDone={close} textareaRef={textareaRef} />
    </Modal>
  );
};
