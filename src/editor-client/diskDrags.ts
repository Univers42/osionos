// What a dragged row of a folder on this computer carries, and which drops its trees take (groot
// ADR 0099, ruling 2026-12-13 amendment E). The frame is drawn inside another origin's page, and
// whatever a drag carries can be read by whatever it is dropped on: that page, a text field,
// another program. So a row carries a one-time token and nothing else (LF62), and a drop moves a
// row only when this very document saw a person start that drag, on a row of the same folder
// (LF63), with the frame armed then, no arming since, and still drawn unobscured at the drop (LF64 as
// amendment 5 MW86 reads it).
// With main's client, a row may also land in another frame of the window (machines-writes MW69-
// MW76): an armed, trusted dragstart tells main what the token names, and a drop elsewhere hands the
// token back. A drag that lands nowhere revokes it, and so does the next arming; a disarm alone does
// not, because X blurs the source window just after dragstart (amendment 4, MW79-MW80; MW86).
import type { ExplorerDrags, ForeignDrops } from "../features/ide/ui/explorerContext";
import type { NodeFsClient } from "../features/ide/vfs/nodeFsClient";
import { refusalLine } from "./diskRefusals";

type Held = { nonce: string; rootId: string; rel: string; arm: number | null };
type DragClient = Pick<NodeFsClient, "request">;
/** What one folder's tree adds for a foreign drop: whether it takes writes, and where a refusal is said. */
export type RootDrops = { edits(): boolean; told(line: string | null): void };

export interface DragLedger {
  forRoot(rootId: string, drops?: RootDrops): ExplorerDrags;
  /** Follows the arm gate. Each arming is told apart from the one before: only a new press re-arms. */
  setArmed(armed: boolean): void;
  /** Read at send time, so a rename or delete is held by the gate as it is now, not as it was at render. */
  isArmed(): boolean;
  /** Follows the gate's v2 visibility: a frame drawn under something takes no drop (MW86). */
  setVisible(visible: boolean): void;
  /** The page went hidden: the drag in flight goes with it, whatever is shown later (MW86). */
  pageHidden(): void;
}

function randomNonce(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** One ledger per document: every folder's tree asks it, so a row of one folder is never dropped into another. */
export function createDragLedger(nonce: () => string = randomNonce, client?: DragClient): DragLedger {
  let held: Held | null = null;
  // The last drag this document started by hand, kept past its claim so a drop on its own folder
  // never also goes to main.
  let own: { nonce: string; rootId: string } | null = null;
  let shared: string | null = null;
  let armings = 0;
  let arming: number | null = null;
  let visible = false;
  const armOf = (): number | null => arming;
  // A revoke that fails to arrive leaves the token to main's 30 s expiry (MW69); nothing else to do here.
  const revoke = (): void => {
    if (client && shared) void client.request("dragRevoke", { token: shared }).catch(() => undefined);
    shared = null;
  };
  const share = (made: string, rootId: string, rel: string): void => {
    if (!client || arming === null) return;
    shared = made;
    // A begin main refused leaves nothing to redeem: the drop is answered NotFound and worded there.
    void client.request("dragBegin", { nonce: made, root: rootId, rel }).catch(() => undefined);
  };
  const foreignOf = (rootId: string, drops: RootDrops | undefined): ForeignDrops | undefined => {
    if (!client || !drops) return undefined;
    return {
      accepts: () => visible && drops.edits() && !(held !== null && held.rootId === rootId),
      drop(token, toDir, copy) {
        if (own && own.nonce === token && own.rootId === rootId) return false;
        client.request("dropTransfer", { token, root: rootId, toDir, mode: copy ? "copy" : "cut" }).then(
          () => drops.told(null),
          (error: unknown) => drops.told(refusalLine("drop", error) ?? (error instanceof Error ? error.message : String(error))),
        );
        return true;
      },
    };
  };
  return {
    setArmed(armed) {
      if (armed) {
        armings += 1;
        revoke();
        own = null;
        // Arming takes a trusted press, which no drag in flight makes: a held drag is stale (MW87).
        held = null;
      }
      arming = armed ? armings : null;
    },
    isArmed: () => arming !== null,
    setVisible(next) { visible = next; },
    pageHidden() { held = null; },
    forRoot(rootId, drops) {
      const foreign = foreignOf(rootId, drops);
      return {
        namesPage: false,
        start(rel, trusted) {
          const made = nonce();
          revoke();
          // A drag nobody started by hand gets a token too, and no record: nothing will take it.
          held = trusted ? { nonce: made, rootId, rel, arm: armOf() } : null;
          own = trusted ? { nonce: made, rootId } : null;
          if (trusted) share(made, rootId, rel);
          return made;
        },
        accepts: () => held !== null && held.rootId === rootId,
        claim(value) {
          const drag = held;
          held = null;
          if (!drag || drag.nonce !== value || drag.rootId !== rootId) return null;
          if (shared === value) revoke();
          return drag.arm !== null && drag.arm === armings && visible ? drag.rel : null;
        },
        end(dropEffect) {
          held = null;
          own = null;
          if (dropEffect === "none") revoke();
          else shared = null;
        },
        ...(foreign ? { foreign } : {}),
      };
    },
  };
}
