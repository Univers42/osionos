// The Source Control panel of the desktop files edition (groot ADR 0109 U3): a frame of the same
// app://files page the Explorer frames, told by EDITOR_SCM to show git instead of the folder tree,
// because main serves no other URL to a files frame. Main runs git; the app sees none of it.
import React from "react";

import { desktopFilesPage } from "../model/desktopFilesFrame";
import { EDITOR_SCM } from "../model/editorFrameProtocol";
import { useDesktopFilesFrame } from "../model/useDesktopFilesFrame";

const ignore = (): void => undefined;

export const DesktopSourceControl: React.FC = () => {
  const { frameRef, starts, post } = useDesktopFilesFrame(ignore);
  // A reload of the frame starts it on the folder tree again, so every start is told once more.
  React.useEffect(() => { if (starts > 0) post({ type: EDITOR_SCM }); }, [starts, post]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* 1px inside its slot, like the Explorer's frame: flush, it is never armed (groot ADR 0099 LF31). */}
      <div className="relative min-h-0 w-full flex-1">
        <iframe ref={frameRef} src={desktopFilesPage()} title="Source control on this computer" className="absolute left-px top-px h-[calc(100%-2px)] w-[calc(100%-2px)] border-0 bg-transparent" />
      </div>
      <p className="shrink-0 px-3 py-1.5 text-xs text-[var(--osio-fg-muted)]">Source control works on folders of this computer.</p>
    </div>
  );
};
