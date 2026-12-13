// The Explorer's "This computer" section in the desktop files edition: one frame of the page main
// serves at app://files, which lists the folders the person picked. The app never sees a path or a
// listing; it sends the theme and the Open folder request, and opens a tab in the body for the file
// the frame names by an opaque key and a base name.
import React from "react";

import { DESKTOP_FILES_PAGE } from "../model/desktopFilesFrame";
import { EDITOR_OPEN_TAB, EDITOR_PICK, type EditorToApp } from "../model/editorFrameProtocol";
import { useMachineExplorer } from "../model/machineExplorerStore";
import { openMachineFile } from "../model/machineFileTab";
import { useDesktopFilesFrame } from "../model/useDesktopFilesFrame";

const onMessage = (message: EditorToApp): void => {
  if (message.type === EDITOR_OPEN_TAB) openMachineFile(message.key, message.title);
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
    <div className="relative h-full min-h-0 w-full flex-1">
      <iframe ref={frameRef} src={DESKTOP_FILES_PAGE} title="Folders on this computer" className="absolute inset-0 h-full w-full border-0 bg-transparent" />
    </div>
  );
};
