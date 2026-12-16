// Ruling R265 (groot, asap #265): on this computer, a folder on the way to an open file that other
// accounts can change is said in one quiet line, never with a refused save. Make private… is main's:
// its plan, its box. A folder only root or another account could change gets its sentence, no button.
import { X } from "lucide-react";
import React from "react";

import { Button } from "@osionos/ui/atoms/Button";
import { IconButton } from "@osionos/ui/atoms/IconButton";

import { isInterruptedOutcome, requestMakePrivate, type MakePrivateClient, type MakePrivateRepair, type MakePrivateWords } from "./useMakePrivate";

export const SHARED_CHAIN_LINE = "Other accounts on this computer can change a folder on the way to this file.";

export const LOCAL_PRIVATE_WORDS: MakePrivateWords = {
  repairs: {
    admin: "ASAP runs as this computer's administrator (root), so it will not change folders here.",
    root: "A folder on the way belongs to this computer's administrator, so only they can make it private.",
    other: "A folder on the way belongs to another account on this computer, so only it can make it private.",
    "still-shared": "Even made private, a folder on the way would still let another account replace it.",
    server: "This computer did not let ASAP change that folder's permissions.",
  },
  stillShared: "Some folders could not be made private. Your saves here still work.",
};

export type SharedChain = { shared: false } | { shared: true; repair: MakePrivateRepair | null };

const QUIET: SharedChain = { shared: false };

/** Main's `chainCheck` answer; anything else, a refusal included, has nothing to say. */
export function sharedChainOf(answer: unknown): SharedChain {
  if (typeof answer !== "object" || answer === null) return QUIET;
  const record = answer as { ok?: unknown; shared?: unknown; repair?: unknown };
  if (record.ok !== true || record.shared !== true) return QUIET;
  const known = typeof record.repair === "string" && Object.hasOwn(LOCAL_PRIVATE_WORDS.repairs, record.repair);
  if (record.repair !== undefined && !known) return QUIET;
  return { shared: true, repair: known ? (record.repair as MakePrivateRepair) : null };
}

/** The line as shown: main's repair sentence follows it when only someone else can change the folder. */
export function sharedChainLine(chain: SharedChain): string | null {
  if (!chain.shared) return null;
  return chain.repair ? `${SHARED_CHAIN_LINE} ${LOCAL_PRIVATE_WORDS.repairs[chain.repair]}` : SHARED_CHAIN_LINE;
}

type BarProps = { line: string; onMakePrivate?: () => void; onDismiss(): void };

export const SharedChainBar: React.FC<BarProps> = ({ line, onMakePrivate, onDismiss }) => (
  <div role="status" className="flex shrink-0 items-center gap-2 border-b border-[var(--osio-code-border)] px-3 py-1 text-xs">
    <span className="min-w-0 flex-1">{line}</span>
    {onMakePrivate && <Button size="sm" onClick={onMakePrivate}>Make private…</Button>}
    <IconButton size="xs" label="Dismiss" onClick={onDismiss}><X size={12} /></IconButton>
  </div>
);

type Note = { line: string; again: boolean };
type Props = { client: MakePrivateClient; local: boolean; root: string; rel: string };

export const SharedChainNotice: React.FC<Props> = ({ client, local, root, rel }) => {
  const [chain, setChain] = React.useState<SharedChain>(QUIET);
  const [note, setNote] = React.useState<Note | null>(null);
  const [checks, setChecks] = React.useState(0);

  React.useEffect(() => {
    setChain(QUIET);
    setNote(null);
    if (!local) return undefined;
    let current = true;
    // A check that fails says nothing: the line is advisory and never stands between a key and the disk.
    void client.request("chainCheck", { root, rel }).then((answer) => { if (current) setChain(sharedChainOf(answer)); }, () => undefined);
    return () => { current = false; };
  }, [client, local, root, rel, checks]);

  const makePrivate = React.useCallback(() => {
    void requestMakePrivate(client, root, rel, LOCAL_PRIVATE_WORDS).then((outcome) => {
      if (outcome === "retry") setChecks((count) => count + 1);
      else if (outcome !== "keep") setNote({ line: outcome.line, again: isInterruptedOutcome(outcome) });
    });
  }, [client, root, rel]);

  const dismiss = React.useCallback(() => {
    setChain(QUIET);
    // Main remembers the folder for this run only; a refused dismiss shows the line again next open.
    void client.request("dismissChain", { root, rel }).catch(() => undefined);
  }, [client, root, rel]);

  const line = sharedChainLine(chain);
  if (line === null) return null;
  const offered = chain.shared && chain.repair === null && (note === null || note.again);
  return <SharedChainBar line={note?.line ?? line} onMakePrivate={offered ? makePrivate : undefined} onDismiss={dismiss} />;
};
