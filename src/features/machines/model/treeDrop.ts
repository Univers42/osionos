/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   treeDrop.ts                                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { findBlockLocation, insertBlockRelative } from "../../block-editor/model/blockContextMenu.helpers";
import type { Block } from "../../../entities/block";
import { pageMention } from "../../../entities/page/ui/pageConnections.helpers";
import { decodeBase64, encodeBase64 } from "../../ide/vfs/diskBytes";
import { osOfAgent } from "../../../shared/lib/hostOs";
import { hasDesktopLocalFolders } from "./desktopFilesFrame";
import {
  DROP_IMAGE_LIMIT, DROP_LIFETIME, DROP_TEXT_LIMIT, dropImageType, readDropResult, type DropReason,
} from "./editorFrameProtocol";

export function treeDropEnabled(agent: string, scope?: Parameters<typeof hasDesktopLocalFolders>[0]) {
  return hasDesktopLocalFolders(scope) && osOfAgent(agent) !== "windows";
}

/** Where a drop lands. An empty `blockId` is a page with no block: the drop becomes its first one. */
export type TreeLine = { pageId: string; blockId: string; position: "above" | "below" };
type Start<W> = { source: W; key: string; title: string };
type Pending<T, W> = Start<W> & { id: string; createdAt: number; line: T };

function requestId() {
  const random = crypto.getRandomValues(new Uint8Array(16));
  return encodeBase64(random).replaceAll("+", "-").replaceAll("/", "_").slice(0, 22);
}

function validImage(url: string) {
  if (url.length > 32 + 4 * Math.ceil(DROP_IMAGE_LIMIT / 3)) return false;
  const match = /^data:image\/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(url);
  if (!match) return false;
  try {
    const bytes = decodeBase64(match[2]);
    return bytes.length <= DROP_IMAGE_LIMIT && dropImageType(bytes) === match[1];
  } catch {
    return false;
  }
}

type Answer = { block: Block } | { reason: DropReason };

export function treeDropBlock(title: string, content: unknown): Answer | null {
  const result = readDropResult(content);
  if (!result) return null;
  if (result.kind === "refused") return { reason: result.reason };
  const id = crypto.randomUUID();
  if (result.kind === "page") {
    return /\.omd$/i.test(title) ? { block: { id, type: "paragraph", content: pageMention(result.pageId) } } : null;
  }
  if (result.fileName !== title || /\.omd$/i.test(title)) return null;
  if (result.kind === "image") {
    return validImage(result.dataUrl) ? { block: { id, type: "image", content: "", asset: result.dataUrl } } : null;
  }
  const { text, language, fileName } = result;
  if (!text || text.length > DROP_TEXT_LIMIT || text.includes("\0") || /[\uD800-\uDFFF]/u.test(text)) return null;
  if (new TextEncoder().encode(text).length > DROP_TEXT_LIMIT) return null;
  return { block: { id, type: "code", content: text, fileName, language } };
}

export function createTreeDrop<T extends TreeLine, W extends object = object>() {
  let drag: Start<W> | null = null;
  const pending = new Map<W, Pending<T, W>>();
  const at = (sender: unknown, overlay: object | null) => !!drag && !!overlay && sender === overlay;

  function start(sender: unknown, tree: W | null, key: string, title: string) {
    if (!tree || sender !== tree) return false;
    drag = { source: tree, key, title };
    return true;
  }

  function end(sender: unknown) {
    if (!drag || sender !== drag.source) return false;
    drag = null;
    return true;
  }

  function drop(sender: unknown, overlay: object | null, line: T | null, now: number) {
    if (!drag || !at(sender, overlay)) return null;
    const start = drag;
    drag = null;
    const previous = pending.get(start.source);
    if (!line || (previous && now - previous.createdAt < DROP_LIFETIME)) return null;
    const request = { ...start, id: requestId(), createdAt: now, line };
    pending.set(start.source, request);
    return request;
  }

  function take(source: W, id: string) {
    const request = pending.get(source);
    if (request?.id !== id) return null;
    pending.delete(source);
    return request;
  }

  function content(source: W, id: string, result: unknown, now: number) {
    const request = take(source, id);
    if (!request) return null;
    if (now - request.createdAt >= DROP_LIFETIME) return { ...request, reason: "timeout" as const };
    const answer = treeDropBlock(request.title, result);
    return answer && { ...request, ...answer };
  }

  return { start, end, at, drop, content, take, cancel: () => { drag = null; } };
}

type Position = TreeLine["position"];
type Intent = (block: Block, siblings: Block[], parentId: string | null, x: number, y: number, rect: DOMRect) => { position: string } | null;
type Surface = {
  pageId: string;
  isEmpty(): boolean;
  position(id: string, x: number, y: number, rect: DOMRect): Position | null;
  insert(line: TreeLine, block: Block): boolean;
};

export const treeSurfaces = new WeakMap<HTMLElement, Surface>();

export function treeSurface(pageId: string, current: () => Block[], flush: () => Block[], commit: (blocks: Block[]) => void, intent: Intent): Surface {
  return {
    pageId,
    isEmpty: () => current().length === 0,
    position(id, x, y, rect) {
      const target = findBlockLocation(current(), id);
      if (!target) return null;
      const result = intent(target.block, target.siblings, target.parentId, x, y, rect);
      return result && (result.position === "above" ? "above" : "below");
    },
    insert(line, block) {
      if (line.pageId !== pageId) return false;
      const blocks = flush();
      if (!line.blockId) {
        // The page gained a block since the drop: its line is no longer the one the pointer chose.
        if (blocks.length) return false;
        commit([block]);
        return true;
      }
      // insertBlockRelative appends on a missed lookup. A late read must never move to a different line.
      if (!findBlockLocation(blocks, line.blockId)) return false;
      const side = line.position === "above" ? "before" : "after";
      commit(insertBlockRelative(blocks, line.blockId, block, side).blocks);
      return true;
    },
  };
}

// A kept tab or split pane can have the same block id. Only the article under the pointer paints.
const listeners = new WeakMap<HTMLElement, (position: Position | null) => void>();
let indicator: HTMLElement | null = null;

export function watchTreeLine(element: HTMLElement | null, paint: (position: Position | null) => void) {
  if (!element) return;
  listeners.set(element, paint);
  return () => { listeners.delete(element); };
}

export function showTreeLine(next: { article: HTMLElement; position: Position } | null) {
  if (indicator && indicator !== next?.article) listeners.get(indicator)?.(null);
  indicator = next?.article ?? null;
  if (next) listeners.get(next.article)?.(next.position);
}
