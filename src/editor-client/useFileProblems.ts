// Sends the open file's Problems to the app (ruling 2026-12-14 workbench, U2): under the file's
// disk: uri as it is named now, so a rename moves its problems, and an empty list when the tab
// closes or the file is renamed away. A TS/JS tab hidden for 30 s parks its worker and keeps its
// last items, sent marked stale until it is shown and checked again (amendment 1, WB46–WB48).
import React from "react";

import type { editor, IDisposable } from "../features/ide/model/monacoRuntime";
import { EDITOR_DIAGNOSTICS } from "../features/machines/model/editorFrameProtocol";
import type { FrameDiagnostic } from "../features/machines/model/frameDiagnostics";
import { TS_PROBLEMS_ON } from "./fileLanguageOptions";
import { createParkTimer, frameShown, type Parker } from "./fileTsPark";
import type { EditorSession } from "./session";

export type FileProblemsTarget = {
  enabled: boolean;
  editorRef: React.RefObject<editor.IStandaloneCodeEditor | null>;
  link: EditorSession["link"];
  fileKey: string;
  uri: string;
  name: string;
};

const loadParker = async (codeEditor: editor.IStandaloneCodeEditor): Promise<Parker | null> =>
  TS_PROBLEMS_ON ? (await import("./fileTsService")).tsParkerFor(codeEditor) : null;

export function useFileProblems({ enabled, editorRef, link, fileKey, uri, name }: FileProblemsTarget): void {
  React.useEffect(() => {
    if (!enabled) return;
    let parker: Parker | null = null;
    const tell = (items: FrameDiagnostic[]) =>
      link.tell({ type: EDITOR_DIAGNOSTICS, key: fileKey, uri, items, ...(parker?.stale ? { stale: true as const } : {}) });
    let live = true;
    const stops: (IDisposable | (() => void))[] = [];
    Promise.all([import("./fileLanguages"), editorRef.current ? loadParker(editorRef.current) : null]).then(([{ watchModelProblems }, loaded]) => {
      const model = editorRef.current?.getModel();
      if (!live || !model) return;
      parker = loaded;
      stops.push(watchModelProblems(model, name, (items) => {
        parker?.markersChanged();
        tell(items);
      }));
      if (!parker) return;
      const timer = createParkTimer(parker);
      stops.push(frameShown.listen(timer.shown), timer.dispose);
      timer.shown(frameShown.now());
    }).catch((error: unknown) => console.warn("[editor] the language services did not load; this file shows no problems", error));
    return () => {
      live = false;
      for (const stop of stops) {
        if (typeof stop === "function") stop();
        else stop.dispose();
      }
      parker?.unpark();
      parker = null;
      tell([]);
    };
  }, [enabled, editorRef, link, fileKey, uri, name]);
}
