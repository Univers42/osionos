// A tab holding a file from this computer, or from a machine added over SSH, in the desktop files
// edition: one frame of the files page per pane, told which file to show by its opaque key once the
// page listens (and again if the page restarts). The tab's title comes from the page and is only
// ever a base name; the frame's title names the machine from the list the Explorer reads.
import React from "react";

import { DESKTOP_FILES_PAGE } from "../model/desktopFilesFrame";
import { openDiskPage } from "../model/diskPageTab";
import { EDITOR_OPEN, EDITOR_OPEN_PAGE, EDITOR_REVEAL_IN_EXPLORER, EDITOR_TITLE, type EditorToApp } from "../model/editorFrameProtocol";
import { fileTabFrames, revealFileInExplorer, useFrameMailbox } from "../model/frameMailboxes";
import { useLocalMachinesStore } from "../model/localMachinesStore";
import { fileFrameTitle, markMachineFile } from "../model/machineFileTab";
import { useDesktopFilesFrame } from "../model/useDesktopFilesFrame";

// The page's "Reveal in Explorer View" names only the key; this tab knows which section lists it.
const onMessageOn = (machine: string | undefined) => (message: EditorToApp): void => {
  if (message.type === EDITOR_TITLE) markMachineFile(message.key, message.title, message.dirty);
  // "Edit as page" on an .omd file: the app opens only a page its own store knows (ADR 0100 LF45).
  else if (message.type === EDITOR_OPEN_PAGE) void openDiskPage(message.pageId);
  else if (message.type === EDITOR_REVEAL_IN_EXPLORER) revealFileInExplorer(message.key, machine);
};

export const DesktopFileTab: React.FC<{ fileKey: string; machine?: string }> = ({ fileKey, machine }) => {
  const onMessage = React.useMemo(() => onMessageOn(machine), [machine]);
  const { frameRef, starts, post } = useDesktopFilesFrame(onMessage);
  const machines = useLocalMachinesStore((state) => state.machines);

  React.useEffect(() => {
    if (starts > 0) post({ type: EDITOR_OPEN, key: fileKey });
  }, [starts, fileKey, post]);
  // After the open above, so a menu request queued before the page listened finds its file shown.
  useFrameMailbox(fileTabFrames, fileKey, starts, post);

  return (
    <div className="relative h-full min-h-0 w-full bg-[var(--osio-code-bg)]">
      <iframe ref={frameRef} src={DESKTOP_FILES_PAGE} title={fileFrameTitle(machine, machines)} className="absolute inset-0 h-full w-full border-0" />
    </div>
  );
};
