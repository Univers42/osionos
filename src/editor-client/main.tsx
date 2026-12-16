// The page osionos-node serves at /editor/ (devil verdict 2026-11-01 editor on disk): the Explorer's
// machine section with `?view=explorer`, one editor with `?view=file`. Both link to the app the way
// the terminal page does. Framed by anything but the app's top page, it draws nothing. In the desktop
// files edition the same page is app://files/index.html with no query: a frame shows the folders
// until the app names a file to it, Source Control (EDITOR_SCM) or Run (EDITOR_RUN), so all frame the same URL.
import { FileWarning } from "lucide-react";
import React from "react";
import { createRoot } from "react-dom/client";

import { StateBlock } from "../features/ide/ui/ExplorerStates";
import "./editor.css";
import { pageTookDrag } from "./diskDrags";
import { dropContent } from "./dropContent";
import { EDITOR_DROP_CONTENT, EDITOR_DROP_READ, EDITOR_FOCUS, EDITOR_HOST, EDITOR_ICONS, EDITOR_OPEN, EDITOR_PICK, EDITOR_PREVIEW_ACT, EDITOR_REVEAL, EDITOR_REVEAL_LINE, EDITOR_RUN, EDITOR_SCM, EDITOR_SHOWN, EDITOR_THEME, EDITOR_TREES, readAppToEditor } from "../features/machines/model/editorFrameProtocol";
import type { NodeFsState } from "../features/ide/vfs/nodeFsClient";
import { runKeyedHostItem } from "./desktopHostActions";
import { ExplorerView } from "./ExplorerView";
import { FileView } from "./FileView";
import { ScmView } from "./ScmView";
import { TasksView } from "./TasksView";
import { requestReveal } from "./fileReveal";
import { frameShown } from "./fileTsPark";
import { tsProblems } from "./fileTsSwitch";
import { focusOnArrival, focusShownView } from "./frameFocus";
import { contextMenuAt, replayLoneRightRelease } from "./nativeRowMenu";
import { runPreviewAct } from "./previewActs";
import { editorViewOf, isDesktopFilesPage, startDesktopSession } from "./desktopSession";
import { startEditorSession, type EditorSession } from "./session";
import { applyTheme } from "./theme";
import type { TreesRequest } from "./treesRequest";
import type { RevealRequest } from "./useRevealRequest";

import { receiveLibrary, markFilesFrame } from "../shared/file-kinds/userPacks/library";

markFilesFrame();
const queryView = new URLSearchParams(location.search).get("view");
const desktop = isDesktopFilesPage(location);
if (desktop) replayLoneRightRelease(window, (at) => contextMenuAt(document, at));
// Monaco asks for a language's services once, when a model first takes that language: they must be
// registered before a file's model does, or that frame never checks it. A frame whose services fail
// to load still shows its file, with no problems.
const languagesLoaded: Promise<unknown> = desktop
  ? import("./fileLanguages").catch((error: unknown) => console.warn("[editor] the language services did not load", error))
  : Promise.resolve();

const App: React.FC = () => {
  const [session, setSession] = React.useState<EditorSession | null>(null);
  const [connected, setConnected] = React.useState(false);
  const [epoch, setEpoch] = React.useState(0);
  const [pickRequests, setPickRequests] = React.useState(0);
  const [trees, setTrees] = React.useState<TreesRequest | null>(null);
  const [fileKey, setFileKey] = React.useState<string | null>(null);
  const [scm, setScm] = React.useState(false);
  const [run, setRun] = React.useState(false);
  const [why, setWhy] = React.useState<string | null>(null);
  const [crowded, setCrowded] = React.useState(false);
  const [languagesReady, setLanguagesReady] = React.useState(!desktop);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [reveal, setReveal] = React.useState<RevealRequest | null>(null);
  // Messages arrive on the session's own link, so it exists by the time one names a host item.
  const sessionRef = React.useRef<EditorSession | null>(null);

  React.useEffect(() => {
    const showKey = (key: string) => setReveal((last) => ({ key, n: (last?.n ?? 0) + 1 }));
    const onAppMessage = (data: unknown): boolean => {
      const message = readAppToEditor(data);
      if (!message) return false;
      if (message.type === EDITOR_ICONS) receiveLibrary(message.icons);
      else if (message.type === EDITOR_THEME) applyTheme(message.theme);
      else if (message.type === EDITOR_OPEN) {
        const open = () => { setFileKey(message.key); setWhy(message.why ?? null); };
        // The TS service registers before the file's model exists (fileTsSwitch.ts); a failed load still opens the file.
        if (message.ts) void tsProblems.load().then(open);
        else open();
      }
      else if (message.type === EDITOR_DROP_READ && sessionRef.current?.desktop) {
        const { link, client } = sessionRef.current;
        pageTookDrag();
        void dropContent(client, message.key).then((result) => link.tell({ type: EDITOR_DROP_CONTENT, request: message.request, result }));
      }
      else if (message.type === EDITOR_SCM) setScm(true);
      else if (message.type === EDITOR_RUN) setRun(true);
      else if (message.type === EDITOR_PICK) setPickRequests((count) => count + 1);
      else if (message.type === EDITOR_TREES) setTrees((last) => ({ act: message.act, n: (last?.n ?? 0) + 1 }));
      else if (message.type === EDITOR_FOCUS) focusShownView();
      else if (message.type === EDITOR_REVEAL_LINE) requestReveal({ line: message.line, col: message.col });
      else if (message.type === EDITOR_REVEAL) showKey(message.key);
      else if (message.type === EDITOR_HOST && sessionRef.current) void runKeyedHostItem(sessionRef.current, message.key, message.item, setNotice);
      else if (message.type === EDITOR_SHOWN) frameShown.set(message.shown);
      else if (message.type === EDITOR_PREVIEW_ACT && sessionRef.current) void runPreviewAct(sessionRef.current, message, { reveal: showKey, tell: setNotice });
      return true;
    };
    const onState = (state: NodeFsState) => {
      setConnected(state === "open");
      if (state === "open") setEpoch((count) => count + 1);
    };
    const keep = (started: EditorSession | null) => { sessionRef.current = started; setSession(started); };
    if (desktop) keep(startDesktopSession(onAppMessage, onState, setCrowded));
    else void startEditorSession(onAppMessage, onState).then(keep);
    void languagesLoaded.then(() => setLanguagesReady(true));
    return focusOnArrival();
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
  if (desktop && scm) return <ScmView session={session} epoch={epoch} />;
  if (desktop && run) return <TasksView session={session} epoch={epoch} />;
  if (editorViewOf(desktop, queryView, fileKey) === "file") {
    return languagesReady ? <FileView session={session} fileKey={fileKey} why={why} epoch={epoch} notice={notice} onNotice={setNotice} /> : null;
  }
  return <ExplorerView session={session} pickRequests={pickRequests} trees={trees} epoch={epoch} reveal={reveal} />;
};

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
