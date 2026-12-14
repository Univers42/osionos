// A machine's state in the Explorer, always in words written here (MS25): the header carries a dot
// and the state's name, and a machine that is not ready shows its one fixed line in place of the
// frame, with the one action that state allows. A ready machine's name is screen-reader only, so
// every other state reads as visible text and the dot is never the only signal.
import React from "react";

import { isMacPlatform } from "@/features/ide/model/previewKeys";
import { Button } from "@/shared/ui";

import { machineNoteLines, machineStateCopy, type LocalMachine, type MachineState, type MachineStateCopy } from "../model/localMachines";
import { reconnectMachine } from "../model/useLocalMachines";
import { ForgetMachineButton } from "./ForgetMachineButton";
import { MachineKeyHelp } from "./MachineKeyHelp";

const DOT_TONE: Record<MachineStateCopy["tone"], string> = {
  success: "bg-[var(--osio-success)]",
  warning: "bg-[var(--osio-warning)]",
  danger: "bg-[var(--osio-danger)]",
};

const onMac = (): boolean => typeof navigator !== "undefined" && isMacPlatform(navigator.userAgent);

export const MachineStatusDot: React.FC<{ state: MachineState }> = ({ state }) => {
  const copy = machineStateCopy(state, false);
  return (
    <span className="flex shrink-0 items-center gap-1 text-[var(--osio-fg-subtle)]">
      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_TONE[copy.tone]}`} />
      <span className={state === "ready" ? "sr-only" : "truncate"}>{copy.status}</span>
    </span>
  );
};

export const MachineNotes: React.FC<{ machine: LocalMachine }> = ({ machine }) => {
  const lines = machineNoteLines(machine);
  if (lines.length === 0) return null;
  return (
    <div className="flex flex-col gap-0.5 px-3 py-1 text-xs text-[var(--osio-fg-subtle)]">
      {lines.map((line) => <p key={line} className="break-words">{line}</p>)}
    </div>
  );
};

/** The state's line above a frame kept through a reconnect (F14). */
export const MachineStateLine: React.FC<{ machine: LocalMachine }> = ({ machine }) => {
  const copy = machineStateCopy(machine.state, false);
  return <p role="status" className="shrink-0 break-words px-3 py-1 text-xs text-[var(--osio-fg-subtle)]">{copy.line ?? copy.status}</p>;
};

export const MachineStatePanel: React.FC<{ machine: LocalMachine }> = ({ machine }) => {
  const copy = machineStateCopy(machine.state, onMac());
  return (
    <div role="status" className="flex w-full flex-col items-start gap-2 overflow-y-auto p-3 text-sm text-[var(--osio-fg-muted)]">
      {copy.line && <p className="break-words">{copy.line}</p>}
      {machine.state === "needs-key" && <MachineKeyHelp />}
      {copy.macLine && <p className="break-words">{copy.macLine}</p>}
      <MachineNotes machine={machine} />
      {copy.connect && <Button size="sm" onClick={() => void reconnectMachine(machine)}>{copy.connect}</Button>}
      {copy.forget && <ForgetMachineButton machine={machine} variant="text" />}
    </div>
  );
};
