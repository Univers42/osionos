// One frame of the desktop files page (ruling 2026-12-13 disk file tabs): the Explorer's folder
// tree and each file tab frame the same exact URL, and main serves every such frame of its window.
// The app hears only its own frame at the files origin, and posts only after that frame said it is
// listening, because a post on the frame's `load` can land before the page's listener exists.
import React from "react";
import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import { usePageStore } from "@/store/usePageStore";
import { canEditBody } from "@/store/pageStore.helpers";
import { getCurrentPageAccessContext } from "@/shared/lib/auth/pageAccess";
import { toOnScreenPx } from "@/shared/lib/dom/cssZoom";
import { createTreeDrop, showTreeLine, treeDropEnabled, treeSurfaces, type TreeLine } from "./treeDrop";
import {
  DROP_LIFETIME, EDITOR_DRAG_START, EDITOR_DRAG_END, EDITOR_DRAG_AT, EDITOR_DRAG_DROP, EDITOR_DRAG_STRAY, EDITOR_DROP_CONTENT,
  EDITOR_DROP_READ, EDITOR_FOCUS, EDITOR_READY, EDITOR_THEME, readEditorToApp, type AppToEditor, type EditorToApp, type DropReason,
} from "./editorFrameProtocol";

import { useIconTransport } from "@/shared/file-kinds/userPacks/transport";
import { watchAppearance } from "@/features/ide/ui/watchAppearance";
import { FOCUS_RETURNED } from "@/shared/lib/dom/returnFocus";
import { DESKTOP_FILES_ORIGIN, isFromFilesFrame } from "./desktopFilesFrame";
import { appTheme } from "./editorFrame";

export type DesktopFilesFrame = {
  frameRef: React.RefObject<HTMLIFrameElement | null>;
  /** How many times the frame's page has started; 0 until it listens. A reload counts again. */
  starts: number;
  post(message: AppToEditor): void;
};

export function useDesktopFilesFrame(onMessage: (message: EditorToApp) => void, tree = false): DesktopFilesFrame {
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
    const source = tree && treeDropEnabled(navigator.userAgent) ? frameRef.current?.contentWindow : null;
    const onWindowMessage = (event: MessageEvent) => {
      if (!isFromFilesFrame(event, frameRef.current?.contentWindow)) return;
      const message = readEditorToApp(event.data);
      if (source && message) receiveTreeMessage(source, event.source, message);
      if (message?.type === EDITOR_READY) {
        // The tree's page started again: the drag it announced can no longer end.
        if (source && session.end(source)) stopDrag();
        setStarts((count) => count + 1);
      } else if (message) heard.current(message);
    };
    window.addEventListener("message", onWindowMessage);
    return () => {
      window.removeEventListener("message", onWindowMessage);
      if (source && session.end(source)) stopDrag();
    };
  }, [tree]);

  // The app handed focus back to this frame (returnFocus): the page inside focuses what it shows, an
  // editor or a folder tree's row, or typing goes nowhere (asap #284). Every files frame, one place.
  // Told one frame later and only if the frame still holds the focus: a menu row that gave focus back
  // and then moved it (a terminal, a dialog) must not have it pulled into the frame (0.6.81 bug).
  React.useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    let pending = 0;
    const focusShown = () => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => { if (document.activeElement === frame) post({ type: EDITOR_FOCUS }); });
    };
    frame.addEventListener(FOCUS_RETURNED, focusShown);
    return () => {
      cancelAnimationFrame(pending);
      frame.removeEventListener(FOCUS_RETURNED, focusShown);
    };
  }, [starts, post]);

  React.useEffect(() => {
    if (starts === 0) return undefined;
    post({ type: EDITOR_THEME, theme: appTheme() });
    return watchAppearance(document.documentElement, () => post({ type: EDITOR_THEME, theme: appTheme() }));
  }, [starts, post]);

  useIconTransport(starts, post);
  return { frameRef, starts, post };
}

type Target = TreeLine & { root: HTMLElement; frame: HTMLIFrameElement; article: HTMLElement };
const session = createTreeDrop<Target, Window>();
const overlays = new Map<HTMLIFrameElement, string>();
let idle: number | undefined;
let exits: AbortController | undefined;

const reasons: Record<DropReason, string> = {
  "too-large": "exceeds the limit of 64 KiB for text or 512 KiB for pictures.",
  binary: "is not text or a supported picture.",
  empty: "is empty.",
  sensitive: "looks like a secrets file.",
  unsupported: "cannot be placed in a page.",
  unreadable: "could not be read.",
  timeout: "took too long to read. Try again.",
};

function notice(title: string, reason: string) {
  useToastStore.getState().push({ kind: "warning", title: title + " " + reason });
}

function editableRoot(frame: HTMLIFrameElement, pageId: string) {
  const page = usePageStore.getState().pageById(pageId);
  if (!frame.isConnected || !canEditBody(page, getCurrentPageAccessContext())) return null;
  const root = frame.parentElement?.querySelector<HTMLElement>("[data-tab-visible] [data-tree-page]");
  return root?.dataset.treePage === pageId ? root : null;
}

function receiveTreeMessage(source: Window, sender: unknown, message: EditorToApp) {
  if (message.type === EDITOR_DRAG_START && session.start(sender, source, message.key, message.title)) {
    startDrag();
  }
  if (message.type === EDITOR_DRAG_END && session.end(sender)) stopDrag();
  if (message.type !== EDITOR_DROP_CONTENT || sender !== source) return;
  const answer = session.content(source, message.request, message.result, performance.now());
  if (!answer) return;
  if ("reason" in answer) return notice(answer.title, reasons[answer.reason]);
  const { root, pageId, frame, blockId } = answer.line;
  if (editableRoot(frame, pageId) !== root) return notice(answer.title, "was skipped because the page changed.");
  const there = !blockId || root.querySelector('[data-draggable-block-id="' + CSS.escape(blockId) + '"]');
  if (!there || !treeSurfaces.get(root)?.insert(answer.line, answer.block)) {
    notice(answer.title, "was skipped because the target block is gone.");
  }
}

function overlapsFiles(frame: HTMLIFrameElement) {
  const box = frame.getBoundingClientRect();
  for (const other of document.querySelectorAll<HTMLIFrameElement>('iframe[src^="' + DESKTOP_FILES_ORIGIN + '/"]')) {
    if (overlays.has(other) || other.closest("[inert]")) continue;
    const rect = other.getBoundingClientRect();
    if (rect.left < box.right && rect.right > box.left && rect.top < box.bottom && rect.bottom > box.top) return true;
  }
  return false;
}

// The page hears nothing while the pointer is over the tree or the app's own chrome (another process
// gets no dragover, and the tree's drag events stop at its edge), so silence is not the end of a drag.
// The drop frame's STRAY is: a pointer event there proves it. This clock is only the backstop.
// Caveat: a drag that rests 30 s away from every page is cancelled, and a drag that lost its END holds
// the drop frame over the page until the pointer next moves there.
const IDLE_MS = 30_000;

function resetIdle() {
  window.clearTimeout(idle);
  idle = window.setTimeout(stopDrag, IDLE_MS);
}

export function watchTreeDragExit(host: EventTarget, page: EventTarget, stop: () => void) {
  const controller = new AbortController();
  const { signal } = controller;
  host.addEventListener("blur", stop, { signal });
  host.addEventListener("pagehide", stop, { signal });
  host.addEventListener("keydown", (event) => {
    if ("key" in event && event.key === "Escape") stop();
  }, { signal, capture: true });
  page.addEventListener("visibilitychange", stop, { signal });
  return controller;
}

function startDrag() {
  showTreeLine(null);
  for (const [frame, pageId] of overlays) {
    frame.style.pointerEvents = editableRoot(frame, pageId) && !overlapsFiles(frame) ? "auto" : "none";
  }
  exits?.abort();
  exits = watchTreeDragExit(window, document, stopDrag);
  resetIdle();
}

function stopDrag() {
  session.cancel();
  for (const frame of overlays.keys()) frame.style.pointerEvents = "none";
  showTreeLine(null);
  window.clearTimeout(idle);
  exits?.abort();
}

function targetAt(frame: HTMLIFrameElement, pageId: string, point: { x: number; y: number }): Target | null {
  const root = editableRoot(frame, pageId);
  if (!root || overlapsFiles(frame)) frame.style.pointerEvents = "none";
  if (!root || frame.style.pointerEvents !== "auto") return null;
  const box = frame.getBoundingClientRect();
  const x = box.left + toOnScreenPx(point.x, frame);
  const y = box.top + toOnScreenPx(point.y, frame);
  if (x > box.right || y > box.bottom) return null;
  const surface = treeSurfaces.get(root);
  // A page with no block has no line to choose: anywhere in its pane is its first block.
  if (surface?.isEmpty() && !root.querySelector("article[data-draggable-block-id]")) {
    return { frame, root, pageId, article: root, blockId: "", position: "below" };
  }
  if (y < root.getBoundingClientRect().top) return null;
  const article = articleAt(root, x, y);
  const blockId = article?.dataset.draggableBlockId;
  if (!article || !blockId) return null;
  const position = surface?.position(blockId, x, y, article.getBoundingClientRect());
  return position ? { frame, root, pageId, article, blockId, position } : null;
}

function articleAt(root: HTMLElement, x: number, y: number) {
  // Most points are on a block. Only gaps need the bounding boxes of all the visible siblings.
  for (const element of document.elementsFromPoint(x, y)) {
    if (element instanceof HTMLElement && element.matches("article[data-draggable-block-id]")
      && element.dataset.blockType !== "column_list" && root.contains(element)) return element;
  }
  let anchor: HTMLElement | null = null;
  let distance = Infinity;
  for (const article of root.querySelectorAll<HTMLElement>("article[data-draggable-block-id]")) {
    if (article.dataset.blockType === "column_list") continue;
    const rect = article.getBoundingClientRect();
    if (x < rect.left || x > rect.right || !rect.height) continue;
    const gap = Math.max(0, rect.top - y, y - rect.bottom);
    if (gap > distance) continue;
    distance = gap;
    anchor = article;
  }
  return anchor;
}

function receivePoint(event: MessageEvent, frame: HTMLIFrameElement, pageId: string) {
  const overlay = frame.contentWindow;
  if (!isFromFilesFrame(event, overlay) || !session.at(event.source, overlay)) return;
  const point = readEditorToApp(event.data);
  if (point?.type === EDITOR_DRAG_STRAY) return stopDrag();
  if (point?.type !== EDITOR_DRAG_AT && point?.type !== EDITOR_DRAG_DROP) return;
  const line = targetAt(frame, pageId, point);
  if (point.type === EDITOR_DRAG_AT) {
    resetIdle();
    showTreeLine(line);
    return;
  }
  const request = session.drop(event.source, overlay, line, performance.now());
  stopDrag();
  if (!request) return;
  const { source, id, key } = request;
  source.postMessage({ type: EDITOR_DROP_READ, key, request: id }, DESKTOP_FILES_ORIGIN);
  // Caveat: the tree's own timeout reply may arrive too late, or the tree may have closed.
  window.setTimeout(() => {
    const expired = session.take(source, id);
    if (expired) notice(expired.title, reasons.timeout);
  }, DROP_LIFETIME);
}

export function useTreeOverlay(pageId: string) {
  const ref = React.useRef<HTMLIFrameElement>(null);
  React.useLayoutEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    overlays.set(frame, pageId);
    const receive = (event: MessageEvent) => receivePoint(event, frame, pageId);
    window.addEventListener("message", receive);
    return () => {
      frame.style.pointerEvents = "none";
      overlays.delete(frame);
      window.removeEventListener("message", receive);
    };
  }, [pageId]);
  return ref;
}
