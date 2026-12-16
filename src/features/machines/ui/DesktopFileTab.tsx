// A tab holding a file from this computer, or from a machine added over SSH, in the desktop files
// edition: one frame of the files page per pane, in the file's own scope (MW71: main refuses a root
// from the other scope), told which file to show by its opaque key once the
// page listens (and again if the page restarts). The tab's title comes from the page and is only
// ever a base name; the frame's title names the machine from the list the Explorer reads. Its
// problems go to the Problems panel while the tab is open, and a click there shows the line here.
import React from "react";

import { useIdeRevealBus } from "@/features/ide/model/ideRevealBus";
import { useUIStore } from "@/shared/config/uiStore";
import { useTabShown } from "@/shared/ui/tab-shown/tabShown";
import { frameAllow } from "@/shared/lib/dom/frameAllow";
import { returnFocus } from "@/shared/lib/dom/returnFocus";
import { openPreviewTab } from "@/widgets/workspace-grid";

import { DESKTOP_FILE_FRAME_PERMISSIONS, desktopFilesPage } from "../model/desktopFilesFrame";
import { openDiskPage } from "../model/diskPageTab";
import {
  EDITOR_DIAGNOSTICS,
  EDITOR_OPEN,
  EDITOR_OPEN_PAGE,
  EDITOR_OPEN_PREVIEW,
  EDITOR_REVEAL_IN_EXPLORER,
  EDITOR_REVEAL_LINE,
  EDITOR_SHOWN,
  EDITOR_TITLE,
  type EditorToApp,
} from "../model/editorFrameProtocol";
import { fileTabFrames, revealFileInExplorer, useFrameMailbox } from "../model/frameMailboxes";
import { useLocalMachinesStore } from "../model/localMachinesStore";
import { dropFileDiagnostics, reportFileDiagnostics } from "../model/fileDiagnostics";
import { fileFrameTitle, fileTabPageId, markMachineFile, takeFileReveal, takeFileWhy, takeOpenFocus, useOpenFocusAsk } from "../model/machineFileTab";
import { useDesktopFilesFrame } from "../model/useDesktopFilesFrame";

// The page's "Reveal in Explorer View" and "Open Preview" name only the key; this tab knows which
// section lists it, which is where main's Show Source on the preview goes back to (HL11).
export const onMessageOn = (machine: string | undefined) => (message: EditorToApp): void => {
  if (message.type === EDITOR_TITLE) markMachineFile(message.key, message.title, message.dirty);
  // "Edit as page" on an .omd file: the app opens only a page its own store knows (ADR 0100 LF45).
  else if (message.type === EDITOR_OPEN_PAGE) void openDiskPage(message.pageId);
  else if (message.type === EDITOR_REVEAL_IN_EXPLORER) revealFileInExplorer(message.key, machine);
  else if (message.type === EDITOR_OPEN_PREVIEW) openPreviewTab(message.url, message.title, message.placement, message.file, { live: message.live, machine });
};

export const DesktopFileTab: React.FC<{ fileKey: string; machine?: string }> = ({ fileKey, machine }) => {
  const [frame] = React.useState(() => Symbol("file frame"));
  // Kept for the pane's life, so a page that restarts shows the same notice (groot ADR 0113 BF44).
  const [why] = React.useState(() => takeFileWhy(fileKey));
  // Read once: the setting applies to tabs opened after it changes, and a restarted page hears the same.
  const [ts] = React.useState(() => useUIStore.getState().tsProblems);
  const onMessage = React.useMemo(() => onMessageOn(machine), [machine]);
  const { frameRef, starts, post } = useDesktopFilesFrame((message) => {
    if (message.type !== EDITOR_DIAGNOSTICS) onMessage(message);
    else if (message.key === fileKey) reportFileDiagnostics(frame, { key: fileKey, uri: message.uri, items: message.items, ...(message.stale ? { stale: true } : {}), ...(machine ? { machine } : {}) });
  });
  const machines = useLocalMachinesStore((state) => state.machines);
  const reveal = useIdeRevealBus((state) => state.pending);
  const focusAsk = useOpenFocusAsk((state) => (state.ask?.key === fileKey ? state.ask : null));
  const shown = useTabShown();

  React.useEffect(() => {
    if (starts > 0) post({ type: EDITOR_OPEN, key: fileKey, ...(why === null ? {} : { why }), ...(ts ? { ts: true as const } : {}) });
  }, [starts, fileKey, post, why, ts]);
  // After the open above, so a menu request queued before the page listened finds its file shown.
  useFrameMailbox(fileTabFrames, fileKey, starts, post);
  // Opened by a person: once the page is up, the focus goes to it the way #284 hands it back, and the
  // editor takes it when the file has loaded (asap #292).
  React.useEffect(() => {
    const target = frameRef.current;
    if (starts > 0 && focusAsk && target && takeOpenFocus(focusAsk)) returnFocus(target);
  }, [starts, focusAsk, frameRef]);
  // A hidden TS/JS page parks its checker after 30 s (amendment 1, WB47); a restarted page hears it again.
  React.useEffect(() => {
    if (starts > 0) post({ type: EDITOR_SHOWN, shown });
  }, [starts, shown, post]);
  React.useEffect(() => () => dropFileDiagnostics(frame), [frame]);
  React.useEffect(() => {
    if (starts === 0 || reveal?.pageId !== fileTabPageId(fileKey)) return;
    const at = takeFileReveal(fileKey);
    if (at) post({ type: EDITOR_REVEAL_LINE, ...at });
  }, [starts, reveal, fileKey, post]);

  return (
    <div className="relative h-full min-h-0 w-full bg-[var(--osio-code-bg)]">
      <iframe ref={frameRef} src={desktopFilesPage(machine)} title={fileFrameTitle(machine, machines)} allow={frameAllow(DESKTOP_FILE_FRAME_PERMISSIONS)} className="absolute inset-0 h-full w-full border-0" />
    </div>
  );
};
