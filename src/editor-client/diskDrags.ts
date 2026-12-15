// What a dragged row of a folder on this computer carries, and which drops its trees take (groot
// ADR 0099, ruling 2026-12-13 amendment E). The frame is drawn inside another origin's page, and
// whatever a drag carries can be read by whatever it is dropped on: that page, a text field,
// another program. So a row carries a one-time token and nothing else (LF62), and a drop moves a
// row only when this very document saw a person start that drag, on a row of the same folder
// (LF63).
import type { ExplorerDrags } from "../features/ide/ui/explorerContext";

type Held = { nonce: string; rootId: string; rel: string };

export interface DragLedger {
  forRoot(rootId: string): ExplorerDrags;
}

function randomNonce(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** One ledger per document: every folder's tree asks it, so a row of one folder is never dropped into another. */
export function createDragLedger(nonce: () => string = randomNonce): DragLedger {
  let held: Held | null = null;
  return {
    forRoot: (rootId) => ({
      namesPage: false,
      start(rel, trusted) {
        const made = nonce();
        // A drag nobody started by hand gets a token too, and no record: nothing will take it.
        held = trusted ? { nonce: made, rootId, rel } : null;
        return made;
      },
      accepts: () => held !== null && held.rootId === rootId,
      claim(value) {
        const drag = held;
        held = null;
        if (!drag || drag.nonce !== value || drag.rootId !== rootId) return null;
        return drag.rel;
      },
      end() { held = null; },
    }),
  };
}
