// A tab holding a file from this computer, or from a machine added over SSH, in the desktop files
// edition: one frame of the files page per pane, told which file to show by its opaque key once the
// page listens (and again if the page restarts). The tab's title comes from the page and is only
// ever a base name; the frame's title names the machine from the list the Explorer reads. Its
// problems go to the Problems panel while the tab is open, and a click there shows the line here.
import React from "react";

import { useIdeRevealBus } from "@/features/ide/model/ideRevealBus";
import { useTabShown } from "@/shared/ui/tab-shown/tabShown";

import { DESKTOP_FILES_PAGE } from "../model/desktopFilesFrame";
import { openDiskPage } from "../model/diskPageTab";
import { EDITOR_DIAGNOSTICS, EDITOR_OPEN, EDITOR_OPEN_PAGE, EDITOR_REVEAL, EDITOR_SHOWN, EDITOR_TITLE, type EditorToApp } from "../model/editorFrameProtocol";
import { useLocalMachinesStore } from "../model/localMachinesStore";
import { dropFileDiagnostics, reportFileDiagnostics } from "../model/fileDiagnostics";
import { fileFrameTitle, fileTabPageId, markMachineFile, takeFileReveal } from "../model/machineFileTab";
import { useDesktopFilesFrame } from "../model/useDesktopFilesFrame";

const onMessage = (message: EditorToApp): void => {
  if (message.type === EDITOR_TITLE) markMachineFile(message.key, message.title, message.dirty);
  // "Edit as page" on an .omd file: the app opens only a page its own store knows (ADR 0100 LF45).
  else if (message.type === EDITOR_OPEN_PAGE) void openDiskPage(message.pageId);
};

export const DesktopFileTab: React.FC<{ fileKey: string; machine?: string }> = ({ fileKey, machine }) => {
  const [frame] = React.useState(() => Symbol("file frame"));
  const { frameRef, starts, post } = useDesktopFilesFrame((message) => {
    if (message.type !== EDITOR_DIAGNOSTICS) onMessage(message);
    else if (message.key === fileKey) reportFileDiagnostics(frame, { key: fileKey, uri: message.uri, items: message.items, ...(message.stale ? { stale: true } : {}), ...(machine ? { machine } : {}) });
  });
  const machines = useLocalMachinesStore((state) => state.machines);
  const reveal = useIdeRevealBus((state) => state.pending);
  const shown = useTabShown();

  React.useEffect(() => {
    if (starts > 0) post({ type: EDITOR_OPEN, key: fileKey });
  }, [starts, fileKey, post]);
  // A hidden TS/JS page parks its checker after 30 s (amendment 1, WB47); a restarted page hears it again.
  React.useEffect(() => {
    if (starts > 0) post({ type: EDITOR_SHOWN, shown });
  }, [starts, shown, post]);
  React.useEffect(() => () => dropFileDiagnostics(frame), [frame]);
  React.useEffect(() => {
    if (starts === 0 || reveal?.pageId !== fileTabPageId(fileKey)) return;
    const at = takeFileReveal(fileKey);
    if (at) post({ type: EDITOR_REVEAL, ...at });
  }, [starts, reveal, fileKey, post]);

  return (
    <div className="relative h-full min-h-0 w-full bg-[var(--osio-code-bg)]">
      <iframe ref={frameRef} src={DESKTOP_FILES_PAGE} title={fileFrameTitle(machine, machines)} className="absolute inset-0 h-full w-full border-0" />
    </div>
  );
};
