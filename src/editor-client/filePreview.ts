/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   filePreview.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Asking main how a file opens (groot ADR 0113 BF4): main is the only resolver. It answers a token URL for a
// type the web tab renders, or "file" with the reason a browser type could not be shown. The page gets the
// URL and the file's base name, never a path. A reason is shown as a sentence; the file tab still opens.
import { baseName } from "../features/ide/model/workspacePath";
import { EDITOR_OPEN_PREVIEW, type PreviewPlacement } from "../features/machines/model/editorFrameProtocol";
import { isPreviewUrl } from "../shared/lib/webTab/previewUrl";
import { NO_ANSWER } from "./desktopHostActions";
import { openLine, refusalLine } from "./diskRefusals";
import { keyForFile } from "./fileKeys";

export type { PreviewPlacement };

type Client = { request(op: string, fields: Record<string, unknown>): Promise<unknown> };
type PreviewMessage = { type: typeof EDITOR_OPEN_PREVIEW; url: string; title: string; placement: PreviewPlacement; file: string };
type Session = { client: Client; link: { tell(message: PreviewMessage): void } };
type OpenAnswer = { url: string } | { line: string | null };

const fieldOf = (answer: unknown, name: string): unknown =>
  typeof answer === "object" && answer !== null ? (answer as Record<string, unknown>)[name] : undefined;

/** Main's URL, or the sentence to show (null: not a browser type, nothing to say); off-grammar is no answer. */
export async function askOpen(client: Client, at: { root: string; rel: string }): Promise<OpenAnswer> {
  let answer: unknown;
  try {
    answer = await client.request("open", { root: at.root, rel: at.rel });
  } catch (error) {
    return { line: refusalLine("open", error) ?? NO_ANSWER };
  }
  const viewer = fieldOf(answer, "viewer");
  const url = fieldOf(answer, "url");
  if (viewer === "browser" && isPreviewUrl(url)) return { url };
  if (viewer !== "file") return { line: NO_ANSWER };
  const why = fieldOf(answer, "why");
  return { line: typeof why === "string" ? openLine(why) : null };
}

/**
 * One folder's opener. A browser answer goes to the page; otherwise the reason is told and `asFile` opens
 * the file tab. With no `asFile` (the menu's Preview) a file answer is told why nothing previews.
 */
export function openerOf(session: Session, root: string, tell: (line: string) => void) {
  return async (rel: string, placement: PreviewPlacement, asFile?: () => void): Promise<void> => {
    const answer = await askOpen(session.client, { root, rel });
    if ("url" in answer) {
      session.link.tell({ type: EDITOR_OPEN_PREVIEW, url: answer.url, title: baseName(rel), placement, file: keyForFile({ root, rel }) });
      return;
    }
    const line = answer.line ?? (asFile ? null : openLine("not-previewable"));
    if (line !== null) tell(line);
    asFile?.();
  };
}
