/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ProgramNotice.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// Why a program the owner clicked opened in its own window, under the Apps desktop's header. No
// explicit aria-live: a status that declares one reads as a floating layer and would hide a
// program pane it does not cover (nativeViewSlot FLOATING_LAYERS); role="status" is polite already.
import React from "react";
import { X } from "lucide-react";

import { Button } from "@osionos/ui/atoms/Button";
import { IconButton } from "@osionos/ui/atoms/IconButton";
import { BRAND } from "@/shared/config/brand";
import { acceptProgramsOffer, dismissProgramNotice, useProgramNotice } from "@/shared/lib/programs/programBridge";

export const ProgramNotice: React.FC = () => {
  const notice = useProgramNotice((state) => state.notice);
  if (!notice) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 px-6 pb-1 text-xs text-[var(--osio-fg-muted)]">
      <span>{notice.text}</span>
      {notice.offer ? <Button size="sm" onClick={() => void acceptProgramsOffer()}>Open programs inside {BRAND.name} (beta)</Button> : null}
      <IconButton label="Dismiss this note" size="xs" tone="muted" onClick={dismissProgramNotice}><X size={12} /></IconButton>
    </div>
  );
};
