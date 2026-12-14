// Sends the open file's Problems to the app (ruling 2026-12-14 workbench, U2): under the file's
// disk: uri as it is named now, so a rename moves its problems, and an empty list when the tab
// closes or the file is renamed away.
import React from "react";

import type { editor, IDisposable } from "../features/ide/model/monacoRuntime";
import { EDITOR_DIAGNOSTICS } from "../features/machines/model/editorFrameProtocol";
import type { FrameDiagnostic } from "../features/machines/model/frameDiagnostics";
import type { EditorSession } from "./session";

export type FileProblemsTarget = {
  enabled: boolean;
  editorRef: React.RefObject<editor.IStandaloneCodeEditor | null>;
  link: EditorSession["link"];
  fileKey: string;
  uri: string;
  name: string;
};

export function useFileProblems({ enabled, editorRef, link, fileKey, uri, name }: FileProblemsTarget): void {
  React.useEffect(() => {
    if (!enabled) return;
    const tell = (items: FrameDiagnostic[]) => link.tell({ type: EDITOR_DIAGNOSTICS, key: fileKey, uri, items });
    let live = true;
    let watch: IDisposable | null = null;
    import("./fileLanguages").then(({ watchModelProblems }) => {
      const model = editorRef.current?.getModel();
      if (live && model) watch = watchModelProblems(model, name, tell);
    }).catch((error: unknown) => console.warn("[editor] the language services did not load; this file shows no problems", error));
    return () => {
      live = false;
      watch?.dispose();
      tell([]);
    };
  }, [enabled, editorRef, link, fileKey, uri, name]);
}
