// What a machine that needs the owner's key asks them to paste (MW16), as selectable text with a
// copy button, and what that key can still do once pasted.
import React from "react";

import { BROWSE_ONLY_KEY_OPTIONS, KEY_LIMIT_LINE, KEY_OPTIONS_LABEL, WRITE_KEY_OPTIONS } from "../model/machineKeyLine";
import { CommandLine } from "./MachineCommands";

export const MachineKeyHelp: React.FC = () => (
  <div className="flex w-full flex-col gap-1">
    <ul><CommandLine label={KEY_OPTIONS_LABEL} command={WRITE_KEY_OPTIONS} /></ul>
    <p className="break-words">{KEY_LIMIT_LINE}</p>
    <p className="break-words">Use <code className="select-all break-all font-mono">{BROWSE_ONLY_KEY_OPTIONS}</code> to let ASAP read and never write.</p>
  </div>
);
