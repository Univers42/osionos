// What the app and the node's editor page may say to each other (devil verdict 2026-11-01 editor on
// disk, F1): the app's half of the rule that no app code holds a path, a listing or file content.
// Past the terminal's credential messages, the app may ask to show a file by an opaque key, ask for
// the picker, send its theme, and, from a right-click menu, name one of main's host items or a
// reveal for a key. The page may name a file's base name and whether it has unsaved
// changes, and, in the desktop files edition, the id of a page the local page API already serves
// (groot ADR 0100, LF45): an id is not a path, and the app opens it only if its own store knows it.
// A file frame also reports its open file's problems under the file's disk: model uri, a root id and
// a path inside it (ruling 2026-12-14 workbench, WB23), and the app may ask it to show a line
// (EDITOR_REVEAL_LINE), and any frame to take focus back (EDITOR_FOCUS). EDITOR_REVEAL is the folders frame's reveal of a key.
// This computer's frame may hand over a preview URL main minted (groot ADR 0112 LP12): a token, not a
// path, admitted only in main's exact shape.
// Each reader takes unknown input and answers null for anything else, so a new message
// type is a change here, not a stray handler somewhere.

export const EDITOR_OPEN = "osionos-editor/open";
export const EDITOR_PICK = "osionos-editor/pick";
/** A folders frame refreshes or collapses every tree it shows: the "This computer" header's menu. */
export const EDITOR_TREES = "osionos-editor/trees";
export type TreesAct = "refresh" | "collapse";
/** The app handed focus back to this frame: it focuses what it shows, an editor (caret kept) or a tree's row. */
export const EDITOR_FOCUS = "osionos-editor/focus";
/** A frame shows Source Control for this computer's folders instead of the folder tree (groot ADR 0109 U3). */
export const EDITOR_SCM = "osionos-editor/scm";
/** A frame shows the Run panel's tasks for this computer's folders (groot ADR 0109 U4). */
export const EDITOR_RUN = "osionos-editor/run";
export const EDITOR_ICONS = "osionos-editor/icons";
export const EDITOR_THEME = "osionos-editor/theme";
export const EDITOR_OPEN_TAB = "osionos-editor/open-tab";
export const EDITOR_TITLE = "osionos-editor/title";
export const EDITOR_OPEN_PAGE = "osionos-editor/open-page";
export const EDITOR_DIAGNOSTICS = "osionos-editor/diagnostics";
/** A file frame shows a line of its file: a Problems click. */
export const EDITOR_REVEAL_LINE = "osionos-editor/reveal-line";
export const EDITOR_OPEN_PREVIEW = "osionos-editor/open-preview";
/** Whether the frame's tab is the one its pane shows: a hidden TS/JS frame parks its worker. */
export const EDITOR_SHOWN = "osionos-editor/shown";
/** The node-origin pages' own channel: secrets, folder lists, "Open in terminal". */
/** Where "Open in terminal" leaves its path for a terminal page that is still loading. */
export const TERMINAL_REQUEST = "osionos.terminal-request";
export const EDITOR_CHANNEL = "osionos-editor";
export const EDITOR_SHOW_TERMINAL = "osionos-editor/show-terminal";
/** The desktop files page is listening: a message posted on the frame's `load` may beat its listener. */
export const EDITOR_READY = "osionos-editor/ready";
/** A tab's or the editor's right-click menu (WB3): a file frame runs one of main's host items on its file. */
export const EDITOR_HOST = "osionos-editor/host";
/** A folders frame shows the file a key names: its folders open and its row takes the focus. */
export const EDITOR_REVEAL = "osionos-editor/reveal";
/** A file frame asks the app to show its file in the Explorer view. */
export const EDITOR_REVEAL_IN_EXPLORER = "osionos-editor/reveal-in-explorer";
/** A preview's or a file tab's menu (HTML live preview HL11/HL12): a frame opens, shows or reveals the file a
 *  key names, or the file `rel` names inside that file's folder. */
export const EDITOR_PREVIEW_ACT = "osionos-editor/preview-act";
export const PREVIEW_ACTS = ["preview", "livePreview", "source", "reveal"] as const;
export type PreviewAct = (typeof PREVIEW_ACTS)[number];
/** main's host items, run from root + rel (LF25): the only ones a message may name. */
export const FRAME_HOST_ITEMS = ["copyPath", "copyRelPath", "reveal", "openTerminal"] as const;
export type FrameHostItem = (typeof FRAME_HOST_ITEMS)[number];

import { isPreviewRel, isPreviewUrl } from "../../../shared/lib/webTab/previewUrl";
import { isDiskModelUri, readFrameDiagnostics, type FrameDiagnostic } from "./frameDiagnostics";

const KEY = /^[a-z0-9]{16,32}$/;
// A page id as the local page API serves it: a UUID, or one with the mark of a duplicated file.
const PAGE_ID = /^[0-9a-f-]{36}(~copy-[0-9a-f]{8})?$/;
const MAX_TITLE = 255;
// `material` and `motion` too: without them a files frame painted the plain material's text inks
// beside the Liquid Glass explorer it sits in, and kept moving under "reduce motion".
const THEME_ATTRIBUTES = ["theme", "palette", "accent", "density", "radius", "uiScale", "material", "motion"] as const;
const THEME_VALUE = /^[a-z0-9-]{1,32}$/;
const ACCENT_HUE = /^\d{1,3}(\.\d+)?$/;

export type EditorTheme = Partial<Record<(typeof THEME_ATTRIBUTES)[number], string>> & {
  accentHue?: string;
  /** A theme's own `--osio-*` values, which the page's stylesheet cannot know. */
  tokens?: Record<string, string>;
};

export type AppToEditor =
  | { type: typeof EDITOR_ICONS; icons: unknown }
  | { type: typeof EDITOR_OPEN; key: string; why?: string; ts?: true }
  | { type: typeof EDITOR_PICK }
  | { type: typeof EDITOR_TREES; act: TreesAct }
  | { type: typeof EDITOR_FOCUS }
  | { type: typeof EDITOR_SCM }
  | { type: typeof EDITOR_RUN }
  | { type: typeof EDITOR_THEME; theme: EditorTheme }
  | { type: typeof EDITOR_REVEAL_LINE; line: number; col: number }
  | { type: typeof EDITOR_HOST; key: string; item: FrameHostItem }
  | { type: typeof EDITOR_REVEAL; key: string }
  | { type: typeof EDITOR_SHOWN; shown: boolean }
  | { type: typeof EDITOR_PREVIEW_ACT; key: string; action: PreviewAct; rel?: string };

export type EditorToApp =
  | { type: typeof EDITOR_OPEN_TAB; key: string; title: string; side?: true; why?: string }
  | { type: typeof EDITOR_REVEAL_IN_EXPLORER; key: string }
  | { type: typeof EDITOR_TITLE; key: string; title: string; dirty: boolean }
  | { type: typeof EDITOR_OPEN_PAGE; pageId: string }
  | { type: typeof EDITOR_SHOW_TERMINAL }
  | { type: typeof EDITOR_READY }
  | { type: typeof EDITOR_DIAGNOSTICS; key: string; uri: string; items: FrameDiagnostic[]; stale?: true }
  | { type: typeof EDITOR_OPEN_PREVIEW; url: string; title: string; placement: PreviewPlacement; file?: string; live?: true };

/** Beside the focused pane (the menu's Preview) or in it (Open Preview Full Size, a PDF opened). */
export type PreviewPlacement = "beside" | "here";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const isKey = (value: unknown): value is string => typeof value === "string" && KEY.test(value);
const isPreviewAct = (value: unknown): value is PreviewAct => (PREVIEW_ACTS as readonly unknown[]).includes(value);
const isHostItem = (value: unknown): value is FrameHostItem => (FRAME_HOST_ITEMS as readonly unknown[]).includes(value);
// A base name, nothing that could carry a path: the page may only ever name the file's own name.
const isTitle = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= MAX_TITLE && !value.includes("/") && !value.includes("\\");

// Main's reason a file is not shown in a web tab (groot ADR 0113 BF44): a slug the page words itself.
const isWhy = (value: unknown): value is string => typeof value === "string" && /^[a-z][a-z-]{0,31}$/.test(value);
// Absent stays absent; present must be a reason slug, or the whole message is refused.
const whyOf = (value: unknown): { why?: string } | null => (value === undefined ? {} : isWhy(value) ? { why: value } : null);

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
  if (data.type === EDITOR_ICONS) return { type: EDITOR_ICONS, icons: data.icons };
  if (data.type === EDITOR_PICK) return { type: EDITOR_PICK };
  if (data.type === EDITOR_FOCUS) return { type: EDITOR_FOCUS };
  if (data.type === EDITOR_SCM) return { type: EDITOR_SCM };
  if (data.type === EDITOR_TREES) return data.act === "refresh" || data.act === "collapse" ? { type: EDITOR_TREES, act: data.act } : null;
  if (data.type === EDITOR_RUN) return { type: EDITOR_RUN };
  if (data.type === EDITOR_OPEN) {
    const why = whyOf(data.why);
    // `ts` asks the frame to check TS/JS (WB73); sent only as true, so any other value is a fault.
    const ts = data.ts === undefined ? {} : data.ts === true ? { ts: true as const } : null;
    return isKey(data.key) && why && ts ? { type: EDITOR_OPEN, key: data.key, ...why, ...ts } : null;
  }
  if (data.type === EDITOR_REVEAL_LINE) {
    return isLineOrColumn(data.line) && isLineOrColumn(data.col) ? { type: EDITOR_REVEAL_LINE, line: data.line, col: data.col } : null;
  }
  if (data.type === EDITOR_REVEAL) return isKey(data.key) ? { type: EDITOR_REVEAL, key: data.key } : null;
  if (data.type === EDITOR_HOST) return isKey(data.key) && isHostItem(data.item) ? { type: EDITOR_HOST, key: data.key, item: data.item } : null;
  if (data.type === EDITOR_SHOWN) return typeof data.shown === "boolean" ? { type: EDITOR_SHOWN, shown: data.shown } : null;
  if (data.type === EDITOR_PREVIEW_ACT) {
    const rel = data.rel === undefined ? {} : isPreviewRel(data.rel) ? { rel: data.rel } : null;
    return isKey(data.key) && isPreviewAct(data.action) && rel ? { type: EDITOR_PREVIEW_ACT, key: data.key, action: data.action, ...rel } : null;
  }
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
  if (data.type === EDITOR_REVEAL_IN_EXPLORER) return isKey(data.key) ? { type: EDITOR_REVEAL_IN_EXPLORER, key: data.key } : null;
  if (data.type === EDITOR_OPEN_TAB) {
    const why = whyOf(data.why);
    if (!isKey(data.key) || !isTitle(data.title) || !why) return null;
    return { type: EDITOR_OPEN_TAB, key: data.key, title: data.title, ...(data.side === true ? { side: true as const } : {}), ...why };
  }
  if (data.type === EDITOR_OPEN_PREVIEW) {
    // `file` is the frame's opaque file key, so the page can tell two opens of one file apart from
    // two files without ever learning a path (LP11); an older frame sends none. `live` asks main to
    // reload the page on a save (HL4); anything but true is a plain preview.
    const placed = data.placement === "beside" || data.placement === "here";
    const filed = data.file === undefined || isKey(data.file);
    return placed && filed && isPreviewUrl(data.url) && isTitle(data.title)
      ? { type: EDITOR_OPEN_PREVIEW, url: data.url, title: data.title, placement: data.placement as PreviewPlacement, ...(data.file === undefined ? {} : { file: data.file as string }), ...(data.live === true ? { live: true as const } : {}) }
      : null;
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
