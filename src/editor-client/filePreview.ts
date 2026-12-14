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

// Asking main for a local file's preview (groot ADR 0112 LP11, LP20, LP22): the frame names a folder id and
// a rel, main answers a token URL, and the page gets that URL and the file's base name, never a path.
// A refusal is a fixed sentence; a PDF main refuses opens as before, on the binary notice.
import { baseName } from "../features/ide/model/workspacePath";
import { EDITOR_OPEN_PREVIEW, type PreviewPlacement } from "../features/machines/model/editorFrameProtocol";
import { isPreviewUrl } from "../shared/lib/webTab/previewUrl";
import { NO_ANSWER } from "./desktopHostActions";
import { refusalLine } from "./diskRefusals";
import { keyForFile } from "./fileKeys";
import { opensFolderNatively } from "./desktopSession";
import type { EditorSession } from "./session";

export type { PreviewPlacement };

type Client = { request(op: string, fields: Record<string, unknown>): Promise<unknown> };
type PreviewMessage = { type: typeof EDITOR_OPEN_PREVIEW; url: string; title: string; placement: PreviewPlacement; file: string };
type Session = { client: Client; link: { tell(message: PreviewMessage): void } };

// Case-sensitive, as main checks it: rev 1 previews these three only (LP22).
const PREVIEWABLE = /\.(html|htm|pdf)$/;

export const isPreviewable = (name: string): boolean => PREVIEWABLE.test(name);

/** A PDF opened from This computer's frame is a preview where main allows it (LP20); a machine's never. */
export const opensAsPreview = (session: Pick<EditorSession, "desktop" | "machine">, rel: string): boolean =>
  rel.endsWith(".pdf") && opensFolderNatively(session);

/** Main's URL, or the sentence to show; an answer off the LP12 grammar is no answer. */
export async function askPreview(client: Client, at: { root: string; rel: string }): Promise<{ url: string } | { line: string }> {
  let answer: unknown;
  try {
    answer = await client.request("preview", { root: at.root, rel: at.rel });
  } catch (error) {
    return { line: refusalLine("preview", error) ?? NO_ANSWER };
  }
  const url = typeof answer === "object" && answer !== null ? (answer as { url?: unknown }).url : undefined;
  return isPreviewUrl(url) ? { url } : { line: NO_ANSWER };
}

/** One folder's preview runner: a granted preview goes to the page, a refusal to `tell`, then to `onRefused`. */
export function previewsOf(session: Session, root: string, tell: (line: string) => void) {
  return async (rel: string, placement: PreviewPlacement, onRefused?: () => void): Promise<void> => {
    const answer = await askPreview(session.client, { root, rel });
    if ("url" in answer) {
      session.link.tell({ type: EDITOR_OPEN_PREVIEW, url: answer.url, title: baseName(rel), placement, file: keyForFile({ root, rel }) });
      return;
    }
    tell(answer.line);
    onRefused?.();
  };
}
