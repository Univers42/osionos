// The files edition's in-frame language services (ruling 2026-12-14 workbench, U2): Monaco's own
// JSON, CSS/SCSS/Less and HTML workers (and TS/JS once TS_PROBLEMS_ON flips) check the one file this frame shows, with no network
// (fileLanguageOptions.ts), and report its markers as Problems items. Loaded only by the desktop
// files frame, through a dynamic import, so the web /editor/ page never carries these workers.
import { editor, type IDisposable } from "@/features/ide/model/monacoRuntime";
import "monaco-editor/languages/features/css/register";
import "monaco-editor/languages/features/html/register";
import { jsonDefaults } from "monaco-editor/languages/features/json/register";
import type { FrameDiagnostic } from "@/features/machines/model/frameDiagnostics";
import { JSON_OPTIONS, TS_PROBLEMS_ON } from "./fileLanguageOptions";
import { isCheckedFile, markersToItems } from "./fileMarkers";

if (TS_PROBLEMS_ON) {
  import("./fileTsService").catch((error: unknown) => console.warn("[editor] the TS service did not load", error));
}
jsonDefaults.setDiagnosticsOptions(JSON_OPTIONS);

const SERVICE_OWNERS = ["typescript", "javascript", "json", "css", "scss", "less", "html"];

/** Reports `model`'s service markers now and on every change; an unchecked file reports none. */
export function watchModelProblems(
  model: editor.ITextModel,
  name: string,
  report: (items: FrameDiagnostic[]) => void,
): IDisposable {
  const checked = isCheckedFile(name);
  const send = () => {
    if (!checked) for (const owner of SERVICE_OWNERS) editor.setModelMarkers(model, owner, []);
    report(checked ? markersToItems(editor.getModelMarkers({ resource: model.uri })) : []);
  };
  const key = model.uri.toString();
  const watch = editor.onDidChangeMarkers((uris) => {
    if (uris.some((uri) => uri.toString() === key)) send();
  });
  send();
  return watch;
}
