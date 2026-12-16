/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   filePreview.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Asking main how a file opens (groot ADR 0113 BF4): main is the only resolver. It answers a token URL for a
// type the web tab renders, or "file" with the reason a browser type could not be shown. The page gets the
// URL and the file's base name, never a path. A reason travels to the file tab, which shows it as a notice (BF44).
import { isFsError } from "../features/ide/vfs/errors";
import { baseName } from "../features/ide/model/workspacePath";
import { EDITOR_OPEN_PREVIEW, EDITOR_OPEN_TAB, type PreviewPlacement } from "../features/machines/model/editorFrameProtocol";
import { isHtmlName, isPreviewUrl } from "../shared/lib/webTab/previewUrl";
import { NO_ANSWER } from "./desktopHostActions";
import { openLine, refusalLine } from "./diskRefusals";
import { keyForFile } from "./fileKeys";

export type { PreviewPlacement };

type Client = { request(op: string, fields: Record<string, unknown>): Promise<unknown> };
type PreviewMessage = { type: typeof EDITOR_OPEN_PREVIEW; url: string; title: string; placement: PreviewPlacement; file: string; live?: true };
type TabMessage = { type: typeof EDITOR_OPEN_TAB; key: string; title: string; why?: string };
export type PreviewSession = { client: Client; link: { tell(message: PreviewMessage | TabMessage): void } };
type OpenAnswer = { url: string } | { line: string | null; why?: string; noTab?: true };

const fieldOf = (answer: unknown, name: string): unknown =>
  typeof answer === "object" && answer !== null ? (answer as Record<string, unknown>)[name] : undefined;

/** Main's URL, or the sentence to show (null: not a browser type, nothing to say); off-grammar is no answer. */
export async function askOpen(client: Client, at: { root: string; rel: string }): Promise<OpenAnswer> {
  let answer: unknown;
  try {
    answer = await client.request("open", { root: at.root, rel: at.rel });
  } catch (error) {
    const line = refusalLine("open", error) ?? NO_ANSWER;
    // Every read refuses a link out of the folder too, so a file tab would only say it could not be read (#264).
    return isFsError(error) && error.detail === "link-outside" ? { line, noTab: true } : { line };
  }
  const viewer = fieldOf(answer, "viewer");
  const url = fieldOf(answer, "url");
  if (viewer === "browser" && isPreviewUrl(url)) return { url };
  if (viewer !== "file") return { line: NO_ANSWER };
  const why = fieldOf(answer, "why");
  return typeof why === "string" ? { line: openLine(why), why } : { line: null };
}

/**
 * One folder's opener. A browser answer goes to the page; otherwise `asFile` opens the file tab with main's
 * reason, which its notice words, and any other line is told. With no `asFile` (the menu's Preview) a file
 * answer is told why nothing previews. `live` asks main to reload the page on each save (HL4).
 */
export function openerOf(session: PreviewSession, root: string, tell: (line: string) => void) {
  return async (rel: string, placement: PreviewPlacement, asFile?: (why?: string) => void, live = false): Promise<void> => {
    const answer = await askOpen(session.client, { root, rel });
    if ("url" in answer) {
      session.link.tell({ type: EDITOR_OPEN_PREVIEW, url: answer.url, title: baseName(rel), placement, file: keyForFile({ root, rel }), ...(live ? { live: true as const } : {}) });
      return;
    }
    const why = "why" in answer ? answer.why : undefined;
    const line = asFile && why !== undefined ? null : answer.line ?? (asFile ? null : openLine("not-previewable"));
    if (line !== null) tell(line);
    if (!("noTab" in answer)) asFile?.(why);
  };
}

/**
 * The Explorer's click on a file: its web tab, or its file tab carrying main's reason (BF44). HTML is text the
 * owner edits, so it opens as source without asking main; its page comes from the preview items (2026-12-15).
 */
export function clickOpenerOf(session: PreviewSession, root: string, tell: (line: string) => void) {
  const opens = openerOf(session, root, tell);
  const asFile = (rel: string) => (why?: string) => {
    session.link.tell({ type: EDITOR_OPEN_TAB, key: keyForFile({ root, rel }), title: baseName(rel), ...(why === undefined ? {} : { why }) });
  };
  return async (rel: string): Promise<void> => (isHtmlName(rel) ? asFile(rel)() : opens(rel, "here", asFile(rel)));
}
