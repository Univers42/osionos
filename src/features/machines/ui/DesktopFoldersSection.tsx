// The Explorer's "This computer" section in the desktop files edition: one frame of the page main
// serves at app://files, which lists the folders the person picked. The app never sees a path or a
// listing; it sends the theme and the Open folder request, and opens a tab in the body for the file
// the frame names by an opaque key and a base name, or for a page of a folder opened as a workspace,
// named by the id the page API already serves it under.
import React from "react";

import { DESKTOP_FILES_PAGE } from "../model/desktopFilesFrame";
import { openDiskPage } from "../model/diskPageTab";
import { EDITOR_OPEN_PAGE, EDITOR_OPEN_TAB, EDITOR_PICK, type EditorToApp } from "../model/editorFrameProtocol";
import { useMachineExplorer } from "../model/machineExplorerStore";
import { openMachineFile } from "../model/machineFileTab";
import { useDesktopFilesFrame } from "../model/useDesktopFilesFrame";

const onMessage = (message: EditorToApp): void => {
  if (message.type === EDITOR_OPEN_TAB) openMachineFile(message.key, message.title);
  else if (message.type === EDITOR_OPEN_PAGE) void openDiskPage(message.pageId);
};

export const DesktopFoldersSection: React.FC = () => {
  const { frameRef, starts, post } = useDesktopFilesFrame(onMessage);
  const openFolderRequests = useMachineExplorer((state) => state.openFolderRequests);
  const handled = React.useRef(openFolderRequests);

  React.useEffect(() => {
    if (starts === 0 || handled.current === openFolderRequests) return;
    handled.current = openFolderRequests;
    post({ type: EDITOR_PICK });
  }, [starts, openFolderRequests, post]);

  return (
    // The frame stays 1px inside its slot: at the slot's own edge the card's border and the
    // sidebar's splitter touch it, and the frame's page takes changes only while the browser
    // reports it unobscured (groot ADR 0099 LF31; measured on 0.6.21, flush = never armed).
    <div className="relative h-full min-h-0 w-full flex-1">
      <iframe ref={frameRef} src={DESKTOP_FILES_PAGE} title="Folders on this computer" className="absolute left-px top-px h-[calc(100%-2px)] w-[calc(100%-2px)] border-0 bg-transparent" />
    </div>
  );
};
