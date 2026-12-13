// A tab holding a file from this computer in the desktop files edition: one frame of the files page
// per pane, told which file to show by its opaque key once the page listens (and again if the page
// restarts). The tab's title comes from the page and is only ever a base name.
import React from "react";

import { DESKTOP_FILES_PAGE } from "../model/desktopFilesFrame";
import { openDiskPage } from "../model/diskPageTab";
import { EDITOR_OPEN, EDITOR_OPEN_PAGE, EDITOR_TITLE, type EditorToApp } from "../model/editorFrameProtocol";
import { markMachineFile } from "../model/machineFileTab";
import { useDesktopFilesFrame } from "../model/useDesktopFilesFrame";

const onMessage = (message: EditorToApp): void => {
  if (message.type === EDITOR_TITLE) markMachineFile(message.key, message.title, message.dirty);
  // "Edit as page" on an .omd file: the app opens only a page its own store knows (ADR 0100 LF45).
  else if (message.type === EDITOR_OPEN_PAGE) void openDiskPage(message.pageId);
};

export const DesktopFileTab: React.FC<{ fileKey: string }> = ({ fileKey }) => {
  const { frameRef, starts, post } = useDesktopFilesFrame(onMessage);

  React.useEffect(() => {
    if (starts > 0) post({ type: EDITOR_OPEN, key: fileKey });
  }, [starts, fileKey, post]);

  return (
    <div className="relative h-full min-h-0 w-full bg-[var(--osio-code-bg)]">
      <iframe ref={frameRef} src={DESKTOP_FILES_PAGE} title="File on this computer" className="absolute inset-0 h-full w-full border-0" />
    </div>
  );
};
