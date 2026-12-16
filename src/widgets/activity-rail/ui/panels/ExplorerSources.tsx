// Separates the two places a person keeps work: the workspace in the cloud and folders on their own
// computer. Each is a section of one stack, so either can fold or take the height while the files
// opened from it stay in their tabs. The full desktop app reaches its disk through its own explorer
// (verdict F16); the files edition offers the section only when its main serves the folder frame
// (ruling 2026-12-11 local folders, LF24), and its workspace needs no "Cloud" label. When that main
// also serves machines (h6Machines), each computer added over SSH is one more section after this
// computer's, with "Add a machine" below the stack; without it the stack is the two sections only, in the same wrapper.
import { Cloud, FolderOpen, Laptop } from "lucide-react";
import React from "react";

import { ExplorerStack, FRAME_SECTION_MIN_PX, type ExplorerStackSection } from "@/features/ide/ui/ExplorerStack";
import { hasLocalTerminal } from "@/features/ide/model/localPty";
import { IS_LOCAL_FILES_EDITION } from "@/shared/api/client";
import { CLOUD_SECTION, MACHINE_SECTION, sectionCollapsed, sectionWeight, useMachineExplorer } from "@/features/machines/model/machineExplorerStore";
import { useLocalMachinesStore } from "@/features/machines/model/localMachinesStore";
import type { LocalMachine } from "@/features/machines/model/localMachines";
import { useIdleConnects, useLocalMachinePolling } from "@/features/machines/model/useLocalMachines";
import { hasDesktopLocalFolders } from "@/features/machines/model/desktopFilesFrame";
import { DesktopFoldersSection } from "@/features/machines/ui/DesktopFoldersSection";
import { MachineExplorerSection } from "@/features/machines/ui/MachineExplorerSection";
import { AddLocalMachineRow, localMachineSection } from "@/features/machines/ui/localMachineSections";
import { IconButton } from "@osionos/ui/atoms/IconButton";
import { openMachineFolder } from "../../model/panelFocus";
import { ThisComputerMenu, type HeaderMenuAt } from "./ThisComputerMenu";

const NO_MACHINES: readonly LocalMachine[] = [];

type Props = { cloudName: string; children: React.ReactNode };

export const ExplorerSources: React.FC<Props> = ({ cloudName, children }) => {
  const collapsed = useMachineExplorer((state) => state.collapsed);
  const weight = useMachineExplorer((state) => state.weight);
  const toggle = useMachineExplorer((state) => state.toggle);
  const resize = useMachineExplorer((state) => state.resize);
  const desktopFolders = IS_LOCAL_FILES_EDITION && hasDesktopLocalFolders();
  useLocalMachinePolling(desktopFolders);
  const machinesServed = useLocalMachinesStore((state) => state.served) && desktopFolders;
  const machines = useLocalMachinesStore((state) => state.machines);
  useIdleConnects(machinesServed ? machines : NO_MACHINES, collapsed);
  const [menu, setMenu] = React.useState<HeaderMenuAt | null>(null);
  if (hasLocalTerminal() || (IS_LOCAL_FILES_EDITION && !desktopFolders)) return <>{children}</>;

  const sections: ExplorerStackSection[] = [
    {
      id: CLOUD_SECTION,
      title: cloudName,
      detail: IS_LOCAL_FILES_EDITION ? undefined : "Cloud",
      icon: <Cloud size={14} />,
      collapsed: sectionCollapsed(collapsed, CLOUD_SECTION),
      weight: sectionWeight(weight, CLOUD_SECTION),
      children: <div className="flex min-h-0 w-full flex-1 flex-col">{children}</div>,
    },
    {
      id: MACHINE_SECTION,
      title: "This computer",
      icon: <Laptop size={14} />,
      onMenu: desktopFolders ? (at, returnTo) => setMenu({ ...at, returnTo }) : undefined,
      actions: (
        <IconButton label="Open folder" title="Open Folder… (⌘K ⌘O)" onClick={openMachineFolder}>
          <FolderOpen size={14} aria-hidden="true" />
        </IconButton>
      ),
      collapsed: sectionCollapsed(collapsed, MACHINE_SECTION),
      weight: sectionWeight(weight, MACHINE_SECTION),
      minHeight: FRAME_SECTION_MIN_PX,
      children: desktopFolders ? <DesktopFoldersSection /> : <MachineExplorerSection collapsed={sectionCollapsed(collapsed, MACHINE_SECTION)} />,
    },
  ];
  if (machinesServed) sections.push(...machines.map((machine) => localMachineSection(machine, { collapsed, weight })));
  return (
    <ExplorerColumn machinesServed={machinesServed}>
      <ExplorerStack sections={sections} onToggle={toggle} onResize={resize} />
      {menu && <ThisComputerMenu at={menu} onClose={() => setMenu(null)} />}
    </ExplorerColumn>
  );
};

// One wrapper in both states: when the first machines poll flips `served`, a stack that moved into a
// new parent would remount and abort this computer's files frame mid-load (release tour, run 49495341731).
export function ExplorerColumn({ machinesServed, children }: { machinesServed: boolean; children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {children}
      {machinesServed ? <AddLocalMachineRow /> : null}
    </div>
  );
}
