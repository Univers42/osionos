// The "This computer" header's right-click menu, drawn over the whole window like the tab menu.
// Refresh and Collapse All go to the section's files frame through the store, as Open Folder does.
import React from "react";
import { createPortal } from "react-dom";

import { useMachineExplorer } from "@/features/machines/model/machineExplorerStore";
import { ContextMenu } from "@/shared/ui/molecules/ContextMenu";
import { openMachineFolder } from "../../model/panelFocus";
import { thisComputerMenuItems, type ThisComputerMenuId } from "../../model/thisComputerMenuItems";

export type HeaderMenuAt = { x: number; y: number; returnTo: HTMLElement };

const run = (id: ThisComputerMenuId): void => {
  if (id === "add") openMachineFolder();
  else useMachineExplorer.getState().requestTrees(id);
};

export const ThisComputerMenu: React.FC<{ at: HeaderMenuAt; onClose(): void }> = ({ at, onClose }) =>
  createPortal(
    <ContextMenu<ThisComputerMenuId>
      at={at}
      label="This computer actions"
      items={thisComputerMenuItems()}
      onRun={run}
      onClose={(refocus = true) => { onClose(); if (refocus) at.returnTo.focus(); }}
    />,
    document.body,
  );
