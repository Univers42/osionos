/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ProgramsInsideSetting.tsx                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// Settings > Editing > Desktop app: whether a program from this computer opens in a tab. Main keeps
// the answer and asks the owner in its own box (OR11); the page only asks main to ask. A button, not
// a switch: showing the current state would need programs.available(), which opens an X11
// connection in main, and drawing Settings must cost nothing.

import React, { useState } from "react";

import { canChooseProgramsInside, chooseProgramsInside } from "@/shared/lib/programs/programBridge";
import { Button } from "@/shared/ui";
import { SettingRow } from "../ui/settingsKit";

const TITLE = "Open programs inside osionos (beta)";
const ASK = "A program from this computer opens in a tab instead of its own window, where this desktop can hold it. Your desktop asks you to confirm.";
const ON = "On: from your next click, a program opens in a tab where this desktop can hold it.";
const OFF = "Off: programs open in their own window.";

export const ProgramsInsideSetting: React.FC = () => {
  const [answer, setAnswer] = useState<boolean | null>(null);
  if (!canChooseProgramsInside()) return null;
  const choose = () => void chooseProgramsInside().then((on) => { if (on !== null) setAnswer(on); });
  return (
    <SettingRow
      title={TITLE}
      description={answer === null ? ASK : answer ? ON : OFF}
      action={<Button aria-label="Choose whether programs open inside osionos" onClick={choose}>Choose…</Button>}
    />
  );
};
