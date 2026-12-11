// The page osionos-node serves at /editor/ (devil verdict 2026-11-01 editor on disk): the Explorer's
// machine section with `?view=explorer`, one editor with `?view=file`. Both link to the app the way
// the terminal page does. Framed by anything but the app's top page, it draws nothing. In the desktop
// files edition the same page is app://files/index.html, the one frame main pins (LF4), so a file
// opens inside it, with a way back to the folders.
import React from "react";
import { createRoot } from "react-dom/client";

import { Button } from "@osionos/ui/atoms/Button";
import "./editor.css";
import { EDITOR_OPEN, EDITOR_PICK, EDITOR_THEME, readAppToEditor } from "../features/machines/model/editorFrameProtocol";
import type { NodeFsState } from "../features/ide/vfs/nodeFsClient";
import { ExplorerView } from "./ExplorerView";
import { FileView } from "./FileView";
import { isDesktopFilesPage, startDesktopSession } from "./desktopSession";
import { startEditorSession, type EditorSession } from "./session";
import { applyTheme } from "./theme";

const view = new URLSearchParams(location.search).get("view") === "file" ? "file" : "explorer";
const desktop = isDesktopFilesPage(location);

const App: React.FC = () => {
  const [session, setSession] = React.useState<EditorSession | null>(null);
  const [connected, setConnected] = React.useState(false);
  const [epoch, setEpoch] = React.useState(0);
  const [pickRequests, setPickRequests] = React.useState(0);
  const [fileKey, setFileKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    const onAppMessage = (data: unknown): boolean => {
      const message = readAppToEditor(data);
      if (!message) return false;
      if (message.type === EDITOR_THEME) applyTheme(message.theme);
      else if (message.type === EDITOR_OPEN) setFileKey(message.key);
      else if (message.type === EDITOR_PICK) setPickRequests((count) => count + 1);
      return true;
    };
    const onState = (state: NodeFsState) => {
      setConnected(state === "open");
      if (state === "open") setEpoch((count) => count + 1);
    };
    if (desktop) setSession(startDesktopSession(onAppMessage, onState, setFileKey));
    else void startEditorSession(onAppMessage, onState).then(setSession);
  }, []);

  if (!session || !connected) return null;
  if (desktop && fileKey) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex h-7 shrink-0 items-center border-b border-[var(--osio-border-default)] px-1">
          <Button size="sm" onClick={() => setFileKey(null)}>Back to folders</Button>
        </div>
        <div className="min-h-0 flex-1"><FileView session={session} fileKey={fileKey} epoch={epoch} /></div>
      </div>
    );
  }
  if (view === "file") return <FileView session={session} fileKey={fileKey} epoch={epoch} />;
  return <ExplorerView session={session} pickRequests={pickRequests} epoch={epoch} />;
};

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
