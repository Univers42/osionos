// The Explorer's "This computer" section in the desktop files edition: one frame of the page main
// serves at app://files, which lists the folders the person picked and reads them read-only. The app
// never sees a path or a listing; it sends the theme and the Open folder request, and only after the
// frame says it is listening.
import React from "react";

import { watchAppearance } from "@/features/ide/ui/watchAppearance";
import { DESKTOP_FILES_ORIGIN, DESKTOP_FILES_PAGE, isFromFilesFrame } from "../model/desktopFilesFrame";
import { appTheme } from "../model/editorFrame";
import { EDITOR_PICK, EDITOR_READY, EDITOR_THEME, readEditorToApp, type AppToEditor } from "../model/editorFrameProtocol";
import { useMachineExplorer } from "../model/machineExplorerStore";

export const DesktopFoldersSection: React.FC = () => {
  const frameRef = React.useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = React.useState(false);
  const openFolderRequests = useMachineExplorer((state) => state.openFolderRequests);
  const handled = React.useRef(openFolderRequests);

  const post = React.useCallback((message: AppToEditor) => {
    frameRef.current?.contentWindow?.postMessage(message, DESKTOP_FILES_ORIGIN);
  }, []);

  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isFromFilesFrame(event, frameRef.current?.contentWindow)) return;
      if (readEditorToApp(event.data)?.type === EDITOR_READY) setReady(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  React.useEffect(() => {
    if (!ready) return;
    post({ type: EDITOR_THEME, theme: appTheme() });
    return watchAppearance(document.documentElement, () => post({ type: EDITOR_THEME, theme: appTheme() }));
  }, [ready, post]);

  React.useEffect(() => {
    if (!ready || handled.current === openFolderRequests) return;
    handled.current = openFolderRequests;
    post({ type: EDITOR_PICK });
  }, [ready, openFolderRequests, post]);

  return (
    <div className="relative h-full min-h-0 w-full flex-1">
      <iframe ref={frameRef} src={DESKTOP_FILES_PAGE} title="Folders on this computer" className="absolute inset-0 h-full w-full border-0 bg-transparent" />
    </div>
  );
};
