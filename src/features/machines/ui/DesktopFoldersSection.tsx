// The Explorer's "This computer" section in the desktop files edition, and each machine's section:
// one frame of the page main serves at app://files, which lists the folders the person picked. A
// machine's frame carries its id in the query, and a machine that is not ready shows its state's
// fixed line instead of a frame main would refuse (a frame already shown stays through a reconnect). The app never sees a path or a listing; it sends
// the theme, the Open folder request and the header's Refresh and Collapse All, and opens a tab in the body for the file the frame names
// by an opaque key and a base name, or for a page of a folder opened as a workspace, named by the
// id the page API already serves it under.
import React from "react";

import { desktopFilesPage } from "../model/desktopFilesFrame";
import { openDiskPage } from "../model/diskPageTab";
import { EDITOR_OPEN_PAGE, EDITOR_OPEN_PREVIEW, EDITOR_OPEN_TAB, EDITOR_PICK, EDITOR_SHOW_TERMINAL, EDITOR_TREES, type EditorToApp } from "../model/editorFrameProtocol";
import type { LocalMachine } from "../model/localMachines";
import { MACHINE_SECTION, machineSectionId, useMachineExplorer } from "../model/machineExplorerStore";
import { folderFrames, useFrameMailbox } from "../model/frameMailboxes";
import { openMachineFile, openMachineFileToSide } from "../model/machineFileTab";
import { useDesktopFilesFrame } from "../model/useDesktopFilesFrame";
import { machineFrameView } from "../model/machineFrameView";
import { MachineNotes, MachineStateLine, MachineStatePanel } from "./MachineStatus";
import { useWorkbenchStore } from "@/widgets/workbench/model/workbenchStore";
import { openPreviewTab } from "@/widgets/workspace-grid";

// A file opened from a machine's frame carries the machine, so its tab names where the file is.
// Show-terminal only opens the dock: main already queued the shell by ticket (ADR 0109 WB13), so a
// new dock terminal here would start a second one. A preview opens from either frame: main decides what
// a web tab may show, for a machine's file too, and the URL is a token it minted for that file (ADR 0113 BF13).
export const onMessageFrom = (machineId: string | undefined) => (message: EditorToApp): void => {
  if (message.type === EDITOR_OPEN_TAB) (message.side ? openMachineFileToSide : openMachineFile)(message.key, message.title, machineId, message.why);
  else if (message.type === EDITOR_OPEN_PAGE) void openDiskPage(message.pageId);
  else if (message.type === EDITOR_OPEN_PREVIEW) openPreviewTab(message.url, message.title, message.placement, message.file, { live: message.live, machine: machineId });
  else if (message.type === EDITOR_SHOW_TERMINAL) useWorkbenchStore.getState().openDock("terminal");
};

const FilesFrame: React.FC<{ machine?: LocalMachine }> = ({ machine }) => {
  const onMessage = React.useMemo(() => onMessageFrom(machine?.id), [machine?.id]);
  const { frameRef, starts, post } = useDesktopFilesFrame(onMessage, true);
  const sectionId = machine ? machineSectionId(machine.id) : MACHINE_SECTION;
  const openFolderRequests = useMachineExplorer((state) => state.openFolderRequests[sectionId] ?? 0);
  const handled = React.useRef(openFolderRequests);
  const treeRequest = useMachineExplorer((state) => state.treeRequests[sectionId]);
  const treesHandled = React.useRef(treeRequest?.n ?? 0);
  useFrameMailbox(folderFrames, machine?.id ?? "", starts, post);

  React.useEffect(() => {
    if (starts === 0 || handled.current === openFolderRequests) return;
    handled.current = openFolderRequests;
    post({ type: EDITOR_PICK });
  }, [starts, openFolderRequests, post]);

  React.useEffect(() => {
    if (starts === 0 || !treeRequest || treesHandled.current === treeRequest.n) return;
    treesHandled.current = treeRequest.n;
    post({ type: EDITOR_TREES, act: treeRequest.act });
  }, [starts, treeRequest, post]);

  return (
    // The frame stays 1px inside its slot: at the slot's own edge the card's border and the
    // sidebar's splitter touch it, and the frame's page takes changes only while the browser
    // reports it unobscured (groot ADR 0099 LF31; measured on 0.6.21, flush = never armed).
    <div className="relative h-full min-h-0 w-full flex-1">
      <iframe ref={frameRef} src={desktopFilesPage(machine?.id)} title={machine ? `Folders on ${machine.label}` : "Folders on this computer"} className="absolute left-px top-px h-[calc(100%-2px)] w-[calc(100%-2px)] border-0 bg-transparent" />
    </div>
  );
};

const MachineFolders: React.FC<{ machine: LocalMachine }> = ({ machine }) => {
  const [shown, setShown] = React.useState(false);
  const view = machineFrameView(machine.state, shown);
  if (shown !== (view !== "status")) setShown(view !== "status");
  if (view === "status") return <MachineStatePanel machine={machine} />;
  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      {view === "frame-with-status" && <MachineStateLine machine={machine} />}
      <MachineNotes machine={machine} />
      <FilesFrame machine={machine} />
    </div>
  );
};

export const DesktopFoldersSection: React.FC<{ machine?: LocalMachine }> = ({ machine }) =>
  machine ? <MachineFolders machine={machine} /> : <FilesFrame />;
