/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useMonacoEditor.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/09/19 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/09/19 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { editor, KeyCode, KeyMod } from "../model/monacoRuntime";
import { acquireModel, releaseModel } from "../model/monacoModels";
import { registerMonacoLanguages } from "../model/monacoLanguages";
import { indentsWithTabs } from "../model/ideLanguages";
import { registerOpenCodeEditor } from "../model/openCodeEditors";
import { editorFontFamily, OSIO_THEME, watchEditorTheme } from "./monacoTheme";

const SAVE_DEBOUNCE_MS = 1200;

export interface EditorStatus {
  line: number;
  col: number;
  lines: number;
}

export interface MonacoEditorConfig {
  /** Rebuild keys: a new (page, block) is a new editor. */
  pageId: string;
  blockId: string | undefined;
  /** Monaco language id — swapped on the live model, never a rebuild. */
  monacoId: string;
  /** Model URI, fixed at build time; matches the sandbox path so the LSP resolves across files. */
  uri: string;
  readInitialText(): string;
  onSave(text: string): void;
  onStatus(status: EditorStatus): void;
  onRun(): void;
  onFormat(): void;
  /** Every change's full text, undebounced (a live preview debounces it itself). Also fires once at
   *  mount with the loaded text, so it cannot tell a person's edit from the frame's own text. */
  onText?: (text: string) => void;
  /** Fires only inside the model's own change event, never at mount: the caller can tell a change
   *  to the live model from the initial text. A programmatic replace fires it too. */
  onEdit?: () => void;
  /** Extra gutters for this editor; the answer detaches them. The debugger's lives in the app. */
  attachGutter?: (instance: editor.IStandaloneCodeEditor, uri: string) => () => void;
}

export const prefersReducedMotion = (): boolean => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// Posture: what CodeMirror shipped, not Monaco's defaults. No minimap, no
// word-based suggestions (completion is the LSP's or nobody's), no sticky
// scroll, no indent/bracket guides, no bracket-pair colors (the palette owns
// bracket color), and automaticLayout because the IDE's dockable panels and zen
// mode resize the host without a window resize event. Metrics match the shipped
// editor: 13px, 1.6 line-height (21px), 10px vertical padding, tab width 4.
// Indentation is per model (indentsWithTabs + detectIndentation at mount), never
// global: insertSpaces here made Monaco force spaces on every model, so a Makefile
// typed in the IDE failed with "missing separator" and C broke 42's norm.
export const EDITOR_OPTIONS: editor.IStandaloneEditorConstructionOptions = {
  automaticLayout: true,
  fontSize: 13,
  lineHeight: 21,
  fontLigatures: false,
  padding: { top: 10, bottom: 10 },
  tabSize: 4,
  minimap: { enabled: false },
  wordBasedSuggestions: "off",
  suggest: { showWords: false, preview: false },
  // Enter is a new line, Tab accepts: with completion live while typing, Enter turned `pri` into `printf`.
  acceptSuggestionOnEnter: "off",
  scrollBeyondLastLine: false,
  renderLineHighlight: "line",
  folding: true,
  foldingHighlight: false,
  bracketPairColorization: { enabled: false },
  guides: { indentation: false, bracketPairs: false, highlightActiveIndentation: false },
  matchBrackets: "always",
  stickyScroll: { enabled: false },
  selectionHighlight: false,
  occurrencesHighlight: "off",
  renderWhitespace: "none",
  lineNumbersMinChars: 3,
  lineDecorationsWidth: 12,
  overviewRulerBorder: false,
  hideCursorInOverviewRuler: true,
  fixedOverflowWidgets: true,
  scrollbar: { useShadows: false, verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
  codeLens: false,
  inlayHints: { enabled: "off" },
  accessibilitySupport: "auto",
  ariaLabel: "Code editor",
  mouseWheelZoom: false,
  smoothScrolling: false,
  cursorSmoothCaretAnimation: "off",
};

/** Replace the whole document as one undoable edit, keeping the caret at the same offset. */
export function replaceEditorText(instance: editor.IStandaloneCodeEditor, text: string): void {
  const model = instance.getModel();
  if (!model) return;
  const offset = model.getOffsetAt(instance.getPosition() ?? { lineNumber: 1, column: 1 });
  instance.executeEdits("osio", [{ range: model.getFullModelRange(), text }]);
  instance.setPosition(model.getPositionAt(Math.min(offset, text.length)));
}

/**
 * One Monaco editor on `hostRef`, uncontrolled: the model owns the text, the
 * store is written debounced from onDidChangeModelContent and never pushed back
 * while mounted (the caret never jumps). Rebuilt only when (pageId, blockId)
 * changes; the language is swapped on the live model; a pending save is flushed
 * on unmount so switching panes never drops the last keystrokes. Editor AND
 * model are disposed on unmount (StrictMode double-mounts in dev; a leaked model
 * is the classic Monaco memory bug). Callbacks are read through a ref so the
 * built-once keybindings always call the latest closure.
 */
export function useMonacoEditor(
  hostRef: React.RefObject<HTMLDivElement | null>,
  config: MonacoEditorConfig,
): React.MutableRefObject<editor.IStandaloneCodeEditor | null> {
  const editorRef = React.useRef<editor.IStandaloneCodeEditor | null>(null);
  const configRef = React.useRef(config);
  React.useEffect(() => { configRef.current = config; });
  const { pageId, blockId, monacoId } = config;

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host || !blockId) return;
    const current = configRef.current;
    const model = acquireModel(current.uri, current.readInitialText(), "plaintext", pageId);
    model.detectIndentation(!indentsWithTabs(current.uri), 4);
    // The sandbox is Linux whatever the browser runs on: Monaco's default line ending follows
    // the user agent, so in a Windows browser a new Makefile was written "all:\r\n" and make
    // refused it (2026-10-14). A file whose own text holds CRLF keeps it.
    if (!current.readInitialText().includes("\r\n")) model.setEOL(editor.EndOfLineSequence.LF);
    const stopTheme = watchEditorTheme(host);
    const reducedMotion = prefersReducedMotion();
    const instance = editor.create(host, {
      ...EDITOR_OPTIONS,
      model,
      theme: OSIO_THEME,
      fontFamily: editorFontFamily(host),
      cursorBlinking: reducedMotion ? "solid" : "blink",
    });
    editorRef.current = instance;
    // Editor-scoped keybindings (zero conflict with the global automations
    // dispatcher): Cmd/Ctrl+Enter runs, Cmd/Ctrl+Alt+L formats.
    instance.addCommand(KeyMod.CtrlCmd | KeyCode.Enter, () => configRef.current.onRun());
    instance.addCommand(KeyMod.CtrlCmd | KeyMod.Alt | KeyCode.KeyL, () => configRef.current.onFormat());
    const stopBreakpoints = current.attachGutter?.(instance, current.uri);
    const stopRegistry = registerOpenCodeEditor(pageId, { read: () => model.getValue(), replace: (text) => replaceEditorText(instance, text) });

    const reportStatus = () => {
      const position = instance.getPosition();
      configRef.current.onStatus({ line: position?.lineNumber ?? 1, col: position?.column ?? 1, lines: model.getLineCount() });
    };
    let saveTimer: ReturnType<typeof setTimeout> | null = null;
    let pending: string | null = null;
    const flush = () => {
      saveTimer = null;
      if (pending == null) return;
      const text = pending;
      pending = null;
      configRef.current.onSave(text);
    };
    const subscriptions = [
      model.onDidChangeContent(() => {
        pending = model.getValue();
        configRef.current.onEdit?.();
        configRef.current.onText?.(pending);
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(flush, SAVE_DEBOUNCE_MS);
        reportStatus();
      }),
      instance.onDidChangeCursorPosition(reportStatus),
    ];
    reportStatus();
    // The model is rebuilt when the block arrives after mount (content fetched late);
    // a live preview mirrors the model, so it hears the rebuilt text, not only edits.
    configRef.current.onText?.(model.getValue());
    // The mono web font may land after the first paint; Monaco caches glyph
    // widths at creation, so re-measure once the fonts are in.
    void document.fonts.ready.then(() => { if (editorRef.current === instance) editor.remeasureFonts(); });

    return () => {
      if (saveTimer) clearTimeout(saveTimer);
      flush();
      for (const sub of subscriptions) sub.dispose();
      stopTheme();
      stopBreakpoints?.();
      stopRegistry();
      instance.dispose();
      editorRef.current = null;
      releaseModel(model);
    };
  }, [hostRef, pageId, blockId]);

  // The languages are registered by a lazy chunk; the model switches once they are known.
  React.useEffect(() => {
    let active = true;
    void registerMonacoLanguages().then(() => {
      const model = editorRef.current?.getModel();
      if (active && model && !model.isDisposed()) editor.setModelLanguage(model, monacoId);
    });
    return () => { active = false; };
  }, [monacoId, pageId, blockId]);

  return editorRef;
}
