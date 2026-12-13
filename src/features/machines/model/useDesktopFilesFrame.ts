// One frame of the desktop files page (ruling 2026-12-13 disk file tabs): the Explorer's folder
// tree and each file tab frame the same exact URL, and main serves every such frame of its window.
// The app hears only its own frame at the files origin, and posts only after that frame said it is
// listening, because a post on the frame's `load` can land before the page's listener exists.
import React from "react";

import { watchAppearance } from "@/features/ide/ui/watchAppearance";
import { DESKTOP_FILES_ORIGIN, isFromFilesFrame } from "./desktopFilesFrame";
import { appTheme } from "./editorFrame";
import { EDITOR_READY, EDITOR_THEME, readEditorToApp, type AppToEditor, type EditorToApp } from "./editorFrameProtocol";

export type DesktopFilesFrame = {
  frameRef: React.RefObject<HTMLIFrameElement | null>;
  /** How many times the frame's page has started; 0 until it listens. A reload counts again. */
  starts: number;
  post(message: AppToEditor): void;
};

export function useDesktopFilesFrame(onMessage: (message: EditorToApp) => void): DesktopFilesFrame {
  const frameRef = React.useRef<HTMLIFrameElement>(null);
  const [starts, setStarts] = React.useState(0);
  const heard = React.useRef(onMessage);
  React.useEffect(() => { heard.current = onMessage; }, [onMessage]);

  const post = React.useCallback((message: AppToEditor) => {
    frameRef.current?.contentWindow?.postMessage(message, DESKTOP_FILES_ORIGIN);
  }, []);

  // Tells the stylesheet a files frame exists, so cards stop shadowing their neighbours (shell.css).
  React.useEffect(() => { document.documentElement.dataset.osioFilesFrames = ""; }, []);

  React.useEffect(() => {
    const onWindowMessage = (event: MessageEvent) => {
      if (!isFromFilesFrame(event, frameRef.current?.contentWindow)) return;
      const message = readEditorToApp(event.data);
      if (message?.type === EDITOR_READY) setStarts((count) => count + 1);
      else if (message) heard.current(message);
    };
    window.addEventListener("message", onWindowMessage);
    return () => window.removeEventListener("message", onWindowMessage);
  }, []);

  React.useEffect(() => {
    if (starts === 0) return undefined;
    post({ type: EDITOR_THEME, theme: appTheme() });
    return watchAppearance(document.documentElement, () => post({ type: EDITOR_THEME, theme: appTheme() }));
  }, [starts, post]);

  return { frameRef, starts, post };
}
