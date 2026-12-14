// A file tab restored at startup reads before its machine's link is up, and main answers that read
// Interrupted after its 5 s wait (MS8). Nothing tells the tab when the link comes up, so it reads again
// on a backoff instead of keeping "could not be read" until the person reopens it.
// Caveat: rereads stop after REREAD_LIMIT tries (about two minutes); a link that comes up later leaves the
// notice until the tab is reopened or its frame reconnects. Nothing here dials: an idle link comes up only
// when its Explorer section is expanded, so a tab of a folded machine waits out the limit.
import { backoffDelay } from "../features/collab/model/backoff";
import { isFsError } from "../features/ide/vfs/errors";

export const REREAD_LIMIT = 8;
const REREAD = { baseMs: 1000, capMs: 30_000 };

/** How long to wait before reread `attempt` (1-based), or null when this failure is not read again. */
export function rereadDelayOf(error: unknown, attempt: number): number | null {
  if (!isFsError(error) || error.code !== "Interrupted" || attempt > REREAD_LIMIT) return null;
  return backoffDelay(attempt, REREAD);
}

type Schedule = (run: () => void, ms: number) => () => void;
type Rereads<T> = { read: () => Promise<T>; settle: (result: { value: T } | { error: unknown }) => void; schedule?: Schedule };

const timeout: Schedule = (run, ms) => {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
};

/** Settles every answer, rereading an interrupted one; the returned stop cancels the next read and drops late answers. */
export function readRetryingInterrupted<T>({ read, settle, schedule = timeout }: Rereads<T>): () => void {
  let live = true;
  let cancel: () => void = () => undefined;
  const attempt = (tries: number): void => {
    read().then(
      (value) => { if (live) settle({ value }); },
      (error: unknown) => {
        if (!live) return;
        settle({ error });
        const wait = rereadDelayOf(error, tries + 1);
        if (wait !== null) cancel = schedule(() => attempt(tries + 1), wait);
      },
    );
  };
  attempt(0);
  return () => { live = false; cancel(); };
}
