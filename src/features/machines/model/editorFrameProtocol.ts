// What the app and the node's editor page may say to each other (devil verdict 2026-11-01 editor on
// disk, F1): the app's half of the rule that no app code holds a path, a listing or file content.
// Past the terminal's credential messages, the app may ask to show a file by an opaque key, ask for
// the picker, and send its theme. The page may name a file's base name and whether it has unsaved
// changes, and, in the desktop files edition, the id of a page the local page API already serves
// (groot ADR 0100, LF45): an id is not a path, and the app opens it only if its own store knows it.
// A file frame also reports its open file's problems under the file's disk: model uri, a root id and
// a path inside it (ruling 2026-12-14 workbench, WB23), and the app may ask it to show a line.
// Each reader takes unknown input and answers null for anything else, so a new message
// type is a change here, not a stray handler somewhere.

export const EDITOR_OPEN = "osionos-editor/open";
export const EDITOR_PICK = "osionos-editor/pick";
export const EDITOR_THEME = "osionos-editor/theme";
export const EDITOR_OPEN_TAB = "osionos-editor/open-tab";
export const EDITOR_TITLE = "osionos-editor/title";
export const EDITOR_OPEN_PAGE = "osionos-editor/open-page";
export const EDITOR_DIAGNOSTICS = "osionos-editor/diagnostics";
export const EDITOR_REVEAL = "osionos-editor/reveal";
/** Whether the frame's tab is the one its pane shows: a hidden TS/JS frame parks its worker. */
export const EDITOR_SHOWN = "osionos-editor/shown";
/** The node-origin pages' own channel: secrets, folder lists, "Open in terminal". */
/** Where "Open in terminal" leaves its path for a terminal page that is still loading. */
export const TERMINAL_REQUEST = "osionos.terminal-request";
export const EDITOR_CHANNEL = "osionos-editor";
export const EDITOR_SHOW_TERMINAL = "osionos-editor/show-terminal";
/** The desktop files page is listening: a message posted on the frame's `load` may beat its listener. */
export const EDITOR_READY = "osionos-editor/ready";

import { isDiskModelUri, readFrameDiagnostics, type FrameDiagnostic } from "./frameDiagnostics";

const KEY = /^[a-z0-9]{16,32}$/;
// A page id as the local page API serves it: a UUID, or one with the mark of a duplicated file.
const PAGE_ID = /^[0-9a-f-]{36}(~copy-[0-9a-f]{8})?$/;
const MAX_TITLE = 255;
const THEME_ATTRIBUTES = ["theme", "palette", "accent", "density", "radius", "uiScale"] as const;
const THEME_VALUE = /^[a-z0-9-]{1,32}$/;
const ACCENT_HUE = /^\d{1,3}(\.\d+)?$/;

export type EditorTheme = Partial<Record<(typeof THEME_ATTRIBUTES)[number], string>> & {
  accentHue?: string;
  /** A theme's own `--osio-*` values, which the page's stylesheet cannot know. */
  tokens?: Record<string, string>;
};

export type AppToEditor =
  | { type: typeof EDITOR_OPEN; key: string }
  | { type: typeof EDITOR_PICK }
  | { type: typeof EDITOR_THEME; theme: EditorTheme }
  | { type: typeof EDITOR_REVEAL; line: number; col: number }
  | { type: typeof EDITOR_SHOWN; shown: boolean };

export type EditorToApp =
  | { type: typeof EDITOR_OPEN_TAB; key: string; title: string }
  | { type: typeof EDITOR_TITLE; key: string; title: string; dirty: boolean }
  | { type: typeof EDITOR_OPEN_PAGE; pageId: string }
  | { type: typeof EDITOR_SHOW_TERMINAL }
  | { type: typeof EDITOR_READY }
  | { type: typeof EDITOR_DIAGNOSTICS; key: string; uri: string; items: FrameDiagnostic[]; stale?: true };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const isKey = (value: unknown): value is string => typeof value === "string" && KEY.test(value);
// A base name, nothing that could carry a path: the page may only ever name the file's own name.
const isTitle = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= MAX_TITLE && !value.includes("/") && !value.includes("\\");

const isLineOrColumn = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1;

const MAX_THEME_TOKENS = 512;
const TOKEN_NAME = /^--osio-[a-z0-9-]{1,64}$/;
// What a token's value may hold: no semicolon, brace or backslash, and url() is refused below, so
// the app can repaint this page and never make it load anything.
const TOKEN_VALUE = /^[\w\s#%.,()"'/+*-]{1,240}$/;

function readTokens(value: unknown): Record<string, string> | null {
  if (!isRecord(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > MAX_THEME_TOKENS) return null;
  const tokens: Record<string, string> = {};
  for (const [name, token] of entries) {
    if (!TOKEN_NAME.test(name) || typeof token !== "string" || !TOKEN_VALUE.test(token) || /url\s*\(/i.test(token)) return null;
    tokens[name] = token;
  }
  return tokens;
}

function readTheme(value: unknown): EditorTheme | null {
  if (!isRecord(value)) return null;
  const theme: EditorTheme = {};
  for (const name of THEME_ATTRIBUTES) {
    const attribute = value[name];
    if (attribute === undefined) continue;
    if (typeof attribute !== "string" || !THEME_VALUE.test(attribute)) return null;
    theme[name] = attribute;
  }
  if (value.accentHue !== undefined) {
    if (typeof value.accentHue !== "string" || !ACCENT_HUE.test(value.accentHue)) return null;
    theme.accentHue = value.accentHue;
  }
  if (value.tokens !== undefined) {
    const tokens = readTokens(value.tokens);
    if (!tokens) return null;
    theme.tokens = tokens;
  }
  return theme;
}

export function readAppToEditor(data: unknown): AppToEditor | null {
  if (!isRecord(data)) return null;
  if (data.type === EDITOR_PICK) return { type: EDITOR_PICK };
  if (data.type === EDITOR_OPEN) return isKey(data.key) ? { type: EDITOR_OPEN, key: data.key } : null;
  if (data.type === EDITOR_REVEAL) {
    return isLineOrColumn(data.line) && isLineOrColumn(data.col) ? { type: EDITOR_REVEAL, line: data.line, col: data.col } : null;
  }
  if (data.type === EDITOR_SHOWN) return typeof data.shown === "boolean" ? { type: EDITOR_SHOWN, shown: data.shown } : null;
  if (data.type === EDITOR_THEME) {
    const theme = readTheme(data.theme);
    return theme ? { type: EDITOR_THEME, theme } : null;
  }
  return null;
}

export function readEditorToApp(data: unknown): EditorToApp | null {
  if (!isRecord(data)) return null;
  if (data.type === EDITOR_SHOW_TERMINAL) return { type: EDITOR_SHOW_TERMINAL };
  if (data.type === EDITOR_READY) return { type: EDITOR_READY };
  if (data.type === EDITOR_OPEN_TAB) {
    return isKey(data.key) && isTitle(data.title) ? { type: EDITOR_OPEN_TAB, key: data.key, title: data.title } : null;
  }
  if (data.type === EDITOR_OPEN_PAGE) {
    return typeof data.pageId === "string" && PAGE_ID.test(data.pageId) ? { type: EDITOR_OPEN_PAGE, pageId: data.pageId } : null;
  }
  if (data.type === EDITOR_DIAGNOSTICS) {
    const items = readFrameDiagnostics(data.items);
    if (!items || !isKey(data.key) || !isDiskModelUri(data.uri)) return null;
    const read = { type: EDITOR_DIAGNOSTICS, key: data.key, uri: data.uri, items } as const;
    return data.stale === true ? { ...read, stale: true } : read;
  }
  if (data.type === EDITOR_TITLE) {
    return isKey(data.key) && isTitle(data.title) && typeof data.dirty === "boolean"
      ? { type: EDITOR_TITLE, key: data.key, title: data.title, dirty: data.dirty }
      : null;
  }
  return null;
}
