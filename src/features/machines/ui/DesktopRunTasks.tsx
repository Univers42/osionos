// The Run panel of the desktop files edition (groot ADR 0109 U4): a frame of the same app://files
// page the Explorer frames, told by EDITOR_RUN to show the folder's tasks, because main serves no
// other URL to a files frame. Main reads the tasks, asks with its own box and opens the terminal.
import React from "react";

import { RUN_MACHINE_NOTE } from "@/editor-client/tasksModel";
import { desktopFilesPage } from "../model/desktopFilesFrame";
import { EDITOR_RUN } from "../model/editorFrameProtocol";
import { useDesktopFilesFrame } from "../model/useDesktopFilesFrame";
import { onMessageFrom } from "./DesktopFoldersSection";

/** The frame tells the page to show the dock once main started a task, as the Explorer does for a terminal. */
export const onRunFrameMessage = onMessageFrom(undefined);

export const DesktopRunTasks: React.FC = () => {
  const { frameRef, starts, post } = useDesktopFilesFrame(onRunFrameMessage);
  // A reload of the frame starts it on the folder tree again, so every start is told once more.
  React.useEffect(() => { if (starts > 0) post({ type: EDITOR_RUN }); }, [starts, post]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* 1px inside its slot, like the Explorer's frame: flush, it is never armed (groot ADR 0099 LF31). */}
      <div className="relative min-h-0 w-full flex-1">
        <iframe ref={frameRef} src={desktopFilesPage()} title="Tasks on this computer" className="absolute left-px top-px h-[calc(100%-2px)] w-[calc(100%-2px)] border-0 bg-transparent" />
      </div>
      <p className="shrink-0 px-3 py-1.5 text-xs text-[var(--osio-fg-muted)]">{RUN_MACHINE_NOTE}</p>
    </div>
  );
};
