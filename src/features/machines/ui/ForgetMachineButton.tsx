// Forgetting a machine asks first: the desktop drops its routes and its pinned identity, so adding
// it back means confirming its two boxes again. A refusal (a database still attached from it) stays
// in the dialog as the fixed line the model wrote.
import { Trash2 } from "lucide-react";
import React from "react";

import { ConfirmModal } from "@/features/settings/ui/ConfirmModals";
import { Button } from "@/shared/ui";
import { IconButton } from "@osionos/ui/atoms/IconButton";

import type { LocalMachine } from "../model/localMachines";
import { forgetMachine } from "../model/useLocalMachines";

export const ForgetMachineButton: React.FC<{ machine: LocalMachine; variant: "icon" | "text" }> = ({ machine, variant }) => {
  const [asking, setAsking] = React.useState(false);
  const label = `Forget ${machine.label}`;
  return (
    <>
      {variant === "icon" ? (
        <IconButton label={label} title="Forget this machine" onClick={() => setAsking(true)}>
          <Trash2 size={14} aria-hidden="true" />
        </IconButton>
      ) : (
        <Button size="sm" onClick={() => setAsking(true)}>Forget</Button>
      )}
      {asking && (
        <ConfirmModal
          title="Forget this machine?"
          message={`${machine.label} leaves the Explorer and ASAP stops connecting to it. Adding it again asks you to confirm it again.`}
          actionLabel="Forget"
          danger
          onConfirm={() => forgetMachine(machine.id)}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
};
