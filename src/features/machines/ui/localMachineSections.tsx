// The Explorer sections for machines added over SSH (files edition, h6Machines), browsed like
// "This computer": each has its own frame, its own Open folder, and its own fold and height. The
// header names the route the desktop is on, never a host, and the state in words.
import { FolderOpen, Plus, RefreshCw, Server } from "lucide-react";
import React from "react";

import { FRAME_SECTION_MIN_PX, type ExplorerStackSection } from "@/features/ide/ui/ExplorerStack";
import { IconButton } from "@osionos/ui/atoms/IconButton";

import type { LocalMachine } from "../model/localMachines";
import { machineSectionId, sectionCollapsed, sectionWeight, useMachineExplorer } from "../model/machineExplorerStore";
import { reconnectMachine } from "../model/useLocalMachines";
import { AddLocalMachineModal } from "./AddLocalMachineModal";
import { DesktopFoldersSection } from "./DesktopFoldersSection";
import { ForgetMachineButton } from "./ForgetMachineButton";
import { MachineStatusDot } from "./MachineStatus";

type Layout = { collapsed: Record<string, boolean>; weight: Record<string, number> };

const MachineActions: React.FC<{ machine: LocalMachine; sectionId: string }> = ({ machine, sectionId }) => (
  <>
    {machine.state === "ready" && (
      <IconButton label={`Open folder on ${machine.label}`} title="Open Folder…" onClick={() => useMachineExplorer.getState().requestOpenFolder(sectionId)}>
        <FolderOpen size={14} aria-hidden="true" />
      </IconButton>
    )}
    <IconButton label={`Reconnect ${machine.label}`} title="Reconnect" onClick={() => void reconnectMachine(machine)}>
      <RefreshCw size={14} aria-hidden="true" />
    </IconButton>
    <ForgetMachineButton machine={machine} variant="icon" />
  </>
);

// A folded section mounts no frame: the stack only hides its children, and a frame would dial (MS49).
export function localMachineSection(machine: LocalMachine, layout: Layout): ExplorerStackSection {
  const id = machineSectionId(machine.id);
  const collapsed = sectionCollapsed(layout.collapsed, id);
  return {
    id,
    title: machine.label,
    detail: machine.route ?? undefined,
    status: <MachineStatusDot state={machine.state} />,
    icon: <Server size={14} />,
    actions: <MachineActions machine={machine} sectionId={id} />,
    collapsed,
    weight: sectionWeight(layout.weight, id),
    minHeight: FRAME_SECTION_MIN_PX,
    children: collapsed ? null : <DesktopFoldersSection machine={machine} />,
  };
}

export const AddLocalMachineRow: React.FC = () => {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="shrink-0 border-t border-[var(--osio-border-default)]">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-7 w-full items-center gap-1.5 pl-1.5 text-left text-xs font-medium text-[var(--osio-fg-muted)] outline-none hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)] focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[var(--osio-accent)]"
      >
        <Plus size={14} aria-hidden="true" className="ml-5 shrink-0" />
        <span className="truncate">Add a machine</span>
      </button>
      {open && <AddLocalMachineModal onClose={() => setOpen(false)} />}
    </div>
  );
};
