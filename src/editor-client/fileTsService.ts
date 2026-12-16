// The files frame's TS/JS language service (ruling 2026-12-14 workbench, U2). Loaded only when the
// tab asks (fileTsSwitch.ts, WB73): Monaco's TS worker never idles out, so a hidden tab parks it
// (fileTsPark.ts, WB46–WB53) and a shown one recycles it once quiet (fileTsRecycle.ts, WB74).
import { editor, watchNewWorkers } from "@/features/ide/model/monacoRuntime";
import { workerKindFor } from "@/features/ide/model/monacoWorkerRoute";
import { IEditorWorkerService } from "monaco-editor/editor/common/services/editorWorker";
import { StandaloneServices } from "monaco-editor/editor/standalone/browser/standaloneServices";
import { javascriptDefaults, typescriptDefaults } from "monaco-editor/languages/features/typescript/register";
import { TS_COMPILER_OPTIONS, TS_DIAGNOSTICS_OPTIONS } from "./fileLanguageOptions";
import { createParker, ignoreStoppedWorkerRejection, stopIdleEditorWorker, type Parker } from "./fileTsPark";
import { recycleKeepingMarkers, watchWorkerQuiet, type QuietWatch, type WorkerPort } from "./fileTsRecycle";

const TS_DEFAULTS = [typescriptDefaults, javascriptDefaults];

for (const defaults of TS_DEFAULTS) {
  defaults.setCompilerOptions(TS_COMPILER_OPTIONS);
  defaults.setDiagnosticsOptions(TS_DIAGNOSTICS_OPTIONS);
}
window.addEventListener("unhandledrejection", ignoreStoppedWorkerRejection);

const MARKERS = {
  read: (model: editor.ITextModel, owner: string) => editor.getModelMarkers({ resource: model.uri, owner }),
  write: (model: editor.ITextModel, owner: string, markers: readonly unknown[]) => editor.setModelMarkers(model, owner, markers as editor.IMarkerData[]),
};

// Caveat: Monaco's adapter asks `model.isAttachedToEditor()` to choose what to check again; an
// own-property shadow makes it answer false for the one synchronous re-set, then is deleted so the
// prototype method answers again. A Monaco that reads attachment another way re-checks the shown
// file once per recycle: the same markers, one extra worker start.
function runUnattached(models: readonly editor.ITextModel[], run: () => void): void {
  for (const model of models) Object.defineProperty(model, "isAttachedToEditor", { value: () => false, configurable: true });
  try { run(); } finally { for (const model of models) Reflect.deleteProperty(model, "isAttachedToEditor"); }
}

const isTsModel = (model: editor.ITextModel) => ["typescript", "javascript"].includes(model.getLanguageId());
const recycle = () => recycleKeepingMarkers({
  models: () => editor.getModels().filter(isTsModel),
  markers: MARKERS,
  defaults: TS_DEFAULTS,
  unattached: runUnattached,
});
let quiet: QuietWatch | null = null;
watchNewWorkers((worker, label) => {
  if (label !== "typescript" && label !== "javascript") return;
  quiet?.dispose();
  quiet = watchWorkerQuiet(worker as unknown as WorkerPort, recycle);
});
const watchEdits = (model: editor.ITextModel) => model.onDidChangeContent(() => quiet?.edited());
editor.getModels().forEach(watchEdits);
editor.onDidCreateModel(watchEdits);

/** Parks `codeEditor`'s TS/JS worker on request; other languages' workers stop on their own. */
export function tsParkerFor(codeEditor: editor.IStandaloneCodeEditor): Parker {
  return createParker({
    editor: codeEditor,
    markers: MARKERS,
    defaults: TS_DEFAULTS,
    cancelRecycle: () => {
      quiet?.dispose();
      quiet = null;
    },
    watchEditorStarts: (started) => watchNewWorkers((_worker, label) => {
      if (workerKindFor(label) === "editor") started();
    }),
    stopEditorWorker: () => {
      if (!stopIdleEditorWorker(StandaloneServices.get(IEditorWorkerService))) console.warn("[editor] this Monaco has no idle stop for the editor worker; a parked tab keeps it");
    },
  });
}
