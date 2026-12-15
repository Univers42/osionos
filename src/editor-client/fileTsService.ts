// The files frame's TS/JS language service (ruling 2026-12-14 workbench, U2). Loaded only through
// the TS_PROBLEMS_ON gate: Monaco's TS worker never idles out, so a hidden tab parks it
// (fileTsPark.ts, amendment 1, WB46–WB53).
import { editor } from "@/features/ide/model/monacoRuntime";
import { IEditorWorkerService } from "monaco-editor/editor/common/services/editorWorker";
import { StandaloneServices } from "monaco-editor/editor/standalone/browser/standaloneServices";
import { javascriptDefaults, typescriptDefaults } from "monaco-editor/languages/features/typescript/register";
import { TS_COMPILER_OPTIONS, TS_DIAGNOSTICS_OPTIONS } from "./fileLanguageOptions";
import { createParker, ignoreStoppedWorkerRejection, stopIdleEditorWorker, type Parker } from "./fileTsPark";

const TS_DEFAULTS = [typescriptDefaults, javascriptDefaults];

for (const defaults of TS_DEFAULTS) {
  defaults.setCompilerOptions(TS_COMPILER_OPTIONS);
  defaults.setDiagnosticsOptions(TS_DIAGNOSTICS_OPTIONS);
}
window.addEventListener("unhandledrejection", ignoreStoppedWorkerRejection);

/** Parks `codeEditor`'s TS/JS worker on request; other languages' workers stop on their own. */
export function tsParkerFor(codeEditor: editor.IStandaloneCodeEditor): Parker {
  return createParker({
    editor: codeEditor,
    markers: {
      read: (model, owner) => editor.getModelMarkers({ resource: model.uri, owner }),
      write: (model, owner, markers) => editor.setModelMarkers(model, owner, markers as editor.IMarkerData[]),
    },
    defaults: TS_DEFAULTS,
    stopEditorWorker: () => {
      if (!stopIdleEditorWorker(StandaloneServices.get(IEditorWorkerService))) console.warn("[editor] this Monaco has no idle stop for the editor worker; a parked tab keeps it");
    },
  });
}
