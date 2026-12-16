// The Explorer's host items as main's ops (ADR 0109, ruling workbench WB5 WB6 WB10): the frame names a
// folder id and a rel, main resolves and runs them, and nothing but `{}` or a refusal comes back.
import { EDITOR_SHOW_TERMINAL } from "../features/machines/model/editorFrameProtocol";
import type { HostItemId } from "./DesktopRowMenu";
import { isFsError } from "../features/ide/vfs/errors";
import { refusalLine, type HostOp } from "./diskRefusals";
import { SERVE_STARTED, serveRefusalCopy } from "./liveServersModel";
import { fileForKey } from "./fileKeys";

type Client = { request(op: string, fields: Record<string, unknown>): Promise<unknown> };
type At = { root: string; rel: string };

export const NO_ANSWER = "ASAP did not answer, so nothing was done. Try again.";

export function hostRequest(id: HostItemId, at: At): { op: HostOp; fields: Record<string, unknown> } {
  // groot ADR 0122: a server is the whole folder's, so its start names the folder alone.
  if (id === "serveStart") return { op: "serveStart", fields: { root: at.root } };
  const fields = { root: at.root, rel: at.rel };
  if (id === "copyPath" || id === "copyRelPath") return { op: "copyPath", fields: { ...fields, relative: id === "copyRelPath" } };
  return { op: id, fields };
}

/** null when main did it or the owner said no in main's box; else the sentence to show. */
export async function runHostItem(client: Client, id: HostItemId, at: At): Promise<string | null> {
  const { op, fields } = hostRequest(id, at);
  try {
    await client.request(op, fields);
    return null;
  } catch (error) {
    if (isFsError(error) && error.detail === "declined") return null;
    if (op === "serveStart") return serveRefusalCopy(error);
    return refusalLine(op, error) ?? NO_ANSWER;
  }
}

type Session = { client: Client; link: { tell(message: { type: typeof EDITOR_SHOW_TERMINAL }): void } };

/** One folder's runner: a refusal goes to `tell`, and a terminal main opened shows the panel it is in. */
export function hostItemsOf(session: Session, root: string, tell: (line: string) => void) {
  return async (id: HostItemId, rel: string): Promise<void> => {
    const line = await runHostItem(session.client, id, { root, rel });
    if (line !== null) tell(line);
    else if (id === "openTerminal") session.link.tell({ type: EDITOR_SHOW_TERMINAL });
    else if (id === "serveStart") tell(SERVE_STARTED);
  };
}

/** A host item the app names by a file tab's key: run on the file that key means here, or not at all. */
export async function runKeyedHostItem(session: Session, key: string, id: HostItemId, tell: (line: string) => void): Promise<void> {
  const file = fileForKey(key);
  if (file) await hostItemsOf(session, file.root, tell)(id, file.rel);
}
