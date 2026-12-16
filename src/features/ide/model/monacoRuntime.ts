/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   monacoRuntime.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/09/19 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/09/19 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The ONE place the Monaco core enters the bundle. `monaco-editor/editor` is the
// tree-shakeable core (0.56 layout); the editor features are opted into one by
// one below — the shipped CodeMirror posture was "colors and be able to write
// code, no IntelliSense", with the sandbox LSP as the sanctioned exception, so
// the feature set is the editing basics + the widgets those LSP providers need
// (suggest, hover, parameter hints, go-to-definition, problems navigation) and
// nothing that brings its own language smarts (no inline completions, no code
// lens, no sticky scroll, no minimap). The TS/JSON/CSS/HTML services are not
// registered here: the theme editor registers JSON (theme-editor/model/monacoJson.ts);
// the desktop files edition registers all four for its open files (editor-client/fileLanguages.ts);
// the web IDE registers none, so its labels never leave the editor worker.
// Everything importing this module is reached only through LazyCodeFileView or
// the theme editor's lazy chunk, so none of it lands on the warm pane path.
import type { Environment } from "monaco-editor/editor";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import CssWorker from "monaco-editor/languages/features/css/css.worker?worker";
import HtmlWorker from "monaco-editor/languages/features/html/html.worker?worker";
import JsonWorker from "monaco-editor/languages/features/json/json.worker?worker";
import TsWorker from "monaco-editor/languages/features/typescript/ts.worker?worker";
import { workerKindFor, type MonacoWorkerKind } from "./monacoWorkerRoute";
import "monaco-editor/features/anchorSelect/register";
import "monaco-editor/features/bracketMatching/register";
import "monaco-editor/features/caretOperations/register";
import "monaco-editor/features/clipboard/register";
import "monaco-editor/features/comment/register";
import "monaco-editor/features/contextmenu/register";
import "monaco-editor/features/cursorUndo/register";
import "monaco-editor/features/dnd/register";
import "monaco-editor/features/find/register";
import "monaco-editor/features/folding/register";
// Format Document shows only where a formatting provider is registered; the command palette (F1,
// "Command Palette" in the right-click menu) lists the actions already here and adds none.
import "monaco-editor/features/format/register";
import "monaco-editor/features/gotoError/register";
import "monaco-editor/features/gotoLine/register";
import "monaco-editor/features/gotoSymbol/register";
import "monaco-editor/features/hover/register";
import "monaco-editor/features/indentation/register";
import "monaco-editor/features/lineSelection/register";
import "monaco-editor/features/linesOperations/register";
import "monaco-editor/features/links/register";
import "monaco-editor/features/longLinesHelper/register";
import "monaco-editor/features/multicursor/register";
import "monaco-editor/features/parameterHints/register";
import "monaco-editor/features/quickCommand/register";
import "monaco-editor/features/readOnlyMessage/register";
// gotoSymbol already registers Go to Definition, Peek Definition and Go to References (through
// its link contribution); Peek References needs referenceSearch's controller, and Rename Symbol
// needs rename. Each menu item shows only where the model's language registers that provider,
// so a file with no language service gets none of them (asap #237).
import "monaco-editor/features/referenceSearch/register";
import "monaco-editor/features/rename/register";
import "monaco-editor/features/smartSelect/register";
import "monaco-editor/features/snippet/register";
import "monaco-editor/features/suggest/register";
// features/suggest/register (0.56) brings only the inline-completion bridge; the controller
// that owns the suggest widget and Ctrl+Space is registered by editor.main alone. Without
// this line a registered completion provider showed no list (raw mode's console, 2026-11-19:
// no .suggest-widget node, "command 'editor.action.triggerSuggest' not found").
import "monaco-editor/editor/contrib/suggest/browser/suggestController";
import "monaco-editor/features/tokenization/register";
import "monaco-editor/features/toggleTabFocusMode/register";
import "monaco-editor/features/unusualLineTerminators/register";
import "monaco-editor/features/wordOperations/register";
import "monaco-editor/features/wordPartOperations/register";

// The one MonacoEnvironment writer (ruling 2026-12-14 workbench, WB17). A worker
// is constructed only when a registered service asks for its label, so a bundle
// that registers no service never starts one. Assigned once, before the first
// editor is created (this module's evaluation precedes any `editor.create` since
// every caller imports it).
const WORKERS: Record<MonacoWorkerKind, new () => Worker> = {
  editor: EditorWorker, json: JsonWorker, typescript: TsWorker, css: CssWorker, html: HtmlWorker,
};
const runtime = globalThis as { MonacoEnvironment?: Environment };
const workerWatchers = new Set<(worker: Worker, label: string) => void>();
runtime.MonacoEnvironment ??= {
  getWorker: (_id, label) => {
    const worker = new WORKERS[workerKindFor(label)]();
    for (const watch of workerWatchers) watch(worker, label);
    return worker;
  },
};

/** Hears every worker this runtime starts, with its label, before Monaco first posts to it. */
export function watchNewWorkers(watch: (worker: Worker, label: string) => void): () => void {
  workerWatchers.add(watch);
  return () => workerWatchers.delete(watch);
}

// Re-exported as `export … from` (not a destructure) so the `editor` / `languages`
// TypeScript namespaces travel with the values, and `Range` shadows the DOM one.
export { editor, languages, KeyCode, KeyMod, MarkerSeverity, Range, Uri } from "monaco-editor/editor";
export type { IDisposable, IMarkdownString, IPosition, IRange } from "monaco-editor/editor";
