// What a dragged row of a folder on this computer carries, and which drops its trees take (groot
// ADR 0099, ruling 2026-12-13 amendment E). The frame is drawn inside another origin's page, and
// whatever a drag carries can be read by whatever it is dropped on: that page, a text field,
// another program. So a row carries a one-time token and nothing else (LF62), and a drop moves a
// row only when this very document saw a person start that drag, on a row of the same folder
// (LF63), with the frame armed then, no arming since, and still drawn unobscured at the drop (LF64 as
// amendment 5 MW86 reads it). A disarm alone does not refuse: X blurs the window when it takes the
// pointer grab for the drag itself.
import type { ExplorerDrags } from "../features/ide/ui/explorerContext";

type Held = { nonce: string; rootId: string; rel: string; arm: number | null };

export interface DragLedger {
  forRoot(rootId: string): ExplorerDrags;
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
export function createDragLedger(nonce: () => string = randomNonce): DragLedger {
  let held: Held | null = null;
  let armings = 0;
  let arming: number | null = null;
  let visible = false;
  const armOf = (): number | null => arming;
  return {
    setArmed(armed) {
      if (armed) {
        armings += 1;
        // Arming takes a trusted press, which no drag in flight makes: a held drag is stale (MW87).
        held = null;
      }
      arming = armed ? armings : null;
    },
    isArmed: () => arming !== null,
    setVisible(next) { visible = next; },
    pageHidden() { held = null; },
    forRoot: (rootId) => ({
      namesPage: false,
      start(rel, trusted) {
        const made = nonce();
        // A drag nobody started by hand gets a token too, and no record: nothing will take it.
        held = trusted ? { nonce: made, rootId, rel, arm: armOf() } : null;
        return made;
      },
      accepts: () => held !== null && held.rootId === rootId,
      claim(value) {
        const drag = held;
        held = null;
        if (!drag || drag.nonce !== value || drag.rootId !== rootId) return null;
        return drag.arm !== null && drag.arm === armings && visible ? drag.rel : null;
      },
      end() { held = null; },
    }),
  };
}
