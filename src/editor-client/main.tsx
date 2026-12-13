// The page osionos-node serves at /editor/ (devil verdict 2026-11-01 editor on disk): the Explorer's
// machine section with `?view=explorer`, one editor with `?view=file`. Both link to the app the way
// the terminal page does. Framed by anything but the app's top page, it draws nothing. In the desktop
// files edition the same page is app://files/index.html with no query: a frame shows the folders
// until the app names a file to it, so the Explorer and every file tab frame the same URL.
import { FileWarning } from "lucide-react";
import React from "react";
import { createRoot } from "react-dom/client";

import { StateBlock } from "../features/ide/ui/ExplorerStates";
import "./editor.css";
import { EDITOR_OPEN, EDITOR_PICK, EDITOR_THEME, readAppToEditor } from "../features/machines/model/editorFrameProtocol";
import type { NodeFsState } from "../features/ide/vfs/nodeFsClient";
import { ExplorerView } from "./ExplorerView";
import { FileView } from "./FileView";
import { editorViewOf, isDesktopFilesPage, startDesktopSession } from "./desktopSession";
import { startEditorSession, type EditorSession } from "./session";
import { applyTheme } from "./theme";

const queryView = new URLSearchParams(location.search).get("view");
const desktop = isDesktopFilesPage(location);

const App: React.FC = () => {
  const [session, setSession] = React.useState<EditorSession | null>(null);
  const [connected, setConnected] = React.useState(false);
  const [epoch, setEpoch] = React.useState(0);
  const [pickRequests, setPickRequests] = React.useState(0);
  const [fileKey, setFileKey] = React.useState<string | null>(null);
  const [crowded, setCrowded] = React.useState(false);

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
    if (desktop) setSession(startDesktopSession(onAppMessage, onState, setCrowded));
    else void startEditorSession(onAppMessage, onState).then(setSession);
  }, []);

  if (session && !connected && crowded) {
    return (
      <div className="flex h-full items-center justify-center">
        <StateBlock icon={FileWarning} title="Too many files from this computer are open">
          <p>Close another file tab from this computer to show this one.</p>
        </StateBlock>
      </div>
    );
  }
  if (!session || !connected) return null;
  if (editorViewOf(desktop, queryView, fileKey) === "file") return <FileView session={session} fileKey={fileKey} epoch={epoch} />;
  return <ExplorerView session={session} pickRequests={pickRequests} epoch={epoch} />;
};

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
