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
// the answer and asks the owner in its own box (OR11, PP16); the switch shows main's answer and a
// press only asks main to ask, so the page never writes it.
//
// Caveat: the answer is read when the row is drawn. While programs inside are off main answers
// before loading any X11 code, but while they are on it connects to X11 to say whether it can hold
// one now, so opening Settings costs that connection even if no program is opened this run.

import React, { useCallback, useEffect, useState } from "react";

import { BRAND } from "@/shared/config/brand";
import {
  canChooseProgramsInside,
  chooseProgramsInside,
  programsBridge,
  readProgramsInside,
  type ProgramsInsideState,
} from "@/shared/lib/programs/programBridge";
import { Toggle } from "@/shared/ui";
import { SettingRow } from "../ui/settingsKit";

const TITLE = `Open programs inside ${BRAND.name} (beta)`;
const ASK = "A program from this computer opens in a tab instead of its own window, where this desktop can hold it. Your desktop asks you to confirm.";
const ON = "On: a program from this computer opens in a tab where this desktop can hold it.";
const OFF = "Off: programs open in their own window. Your desktop asks you to confirm before turning it on.";

function describe(state: ProgramsInsideState): string {
  if (state.kind === "unknown") return ASK;
  if (state.kind === "off") return OFF;
  if (state.kind === "cannot") return state.why;
  return state.why ? `On, but programs open in their own window for now: ${state.why}` : ON;
}

export const ProgramsInsideRow: React.FC<{ state: ProgramsInsideState; onChoose: () => void }> = ({ state, onChoose }) => (
  <SettingRow
    title={TITLE}
    description={describe(state)}
    action={state.kind === "cannot" ? undefined : <Toggle checked={state.kind === "on"} onChange={onChoose} label={TITLE} />}
  />
);

export const ProgramsInsideSetting: React.FC = () => {
  const bridge = programsBridge();
  const [state, setState] = useState<ProgramsInsideState>({ kind: "unknown" });
  const read = useCallback(() => {
    if (bridge) void readProgramsInside(bridge).then(setState);
  }, [bridge]);
  useEffect(read, [read]);
  if (!canChooseProgramsInside(bridge)) return null;
  const choose = () => void chooseProgramsInside(bridge).then((on) => { if (on !== null) read(); });
  return <ProgramsInsideRow state={state} onChoose={choose} />;
};
