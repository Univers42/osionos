// The Source Control panel's reading of main's git answers (groot ADR 0109 U3, ruling WB28-WB36):
// porcelain-v2's two status codes place a file, a refusal's why picks one fixed line (main never sends
// git's own words, LF25), and a diff's first characters colour it. Import-free of React for its test.
import { isFsError } from "../features/ide/vfs/errors";

export type ScmFile = { rel: string; x: string; y: string; conflict?: boolean; from?: string };
export type ScmHead = { branch: string | null; detached: boolean; initial: boolean; upstream: string | null; ahead: number; behind: number };
export type ScmStatus = ScmHead & { files: ScmFile[]; canWrite: boolean };
export type ScmCommit = { hash: string; short: string; author: string; time: number; subject: string };
export type ScmGroups = Record<"conflicts" | "staged" | "changes" | "untracked", ScmFile[]>;

export const MACHINE_NOTE = "Source control works on folders of this computer.";

/** Porcelain v2 writes "." for an unchanged side and "??" for an untracked file. */
export function scmGroups(files: readonly ScmFile[]): ScmGroups {
  const groups: ScmGroups = { conflicts: [], staged: [], changes: [], untracked: [] };
  for (const file of files) {
    if (file.conflict) groups.conflicts.push(file);
    else if (file.x === "?") groups.untracked.push(file);
    else {
      if (file.x !== ".") groups.staged.push(file);
      if (file.y !== ".") groups.changes.push(file);
    }
  }
  return groups;
}

export function branchLabel(head: ScmHead): string {
  if (head.detached || head.branch === null) return "Detached HEAD";
  if (head.initial) return `${head.branch} (no commits yet)`;
  return head.upstream ? `${head.branch} ↑${head.ahead} ↓${head.behind}` : head.branch;
}

const WHY_COPY: Record<string, string> = {
  "not-a-repo": "This folder is not a git repository of its own, so there is nothing to show here.",
  "git-missing": "Git 2.32 or later was not found on this computer.",
  "git-failed": "Git could not do that in this folder.",
  timeout: "Git took too long to answer. Try again.",
  busy: "Git is busy with this folder. Try again in a moment.",
  "git-identity": "Set your git name and email (git config --global user.name and user.email) before committing.",
  "read-only": "Committing from ASAP is not available on this system yet.",
  "git-off": "Source control is turned off in this build of ASAP Local.",
  machine: MACHINE_NOTE,
  // Discard (ruling scm-row-menus SR3 SR5).
  "git-filter": "Git LFS or another filter manages this file, so ASAP does not discard it. Use git in a terminal.",
  "no-trash": "This could not be moved to the Trash, so nothing was discarded.",
  "restore-failed": "Git could not restore this file. Its version from before is in the Trash.",
  link: "This is a link, and ASAP does not move links to the Trash.",
};

const CHANGED = "This changed since the list was shown, so nothing was done. Look again, then retry.";

const HELD = "Allow edits for this folder in the Explorer to stage and commit here.";

export function refusalCopy(error: unknown): string {
  if (!isFsError(error)) return "Source control could not read this folder.";
  if (error.detail && WHY_COPY[error.detail]) return WHY_COPY[error.detail];
  if (error.code === "Conflict") return CHANGED;
  // A bare ReadOnly is main's editable() refusing a root whose owner has not said yes (LF34).
  return error.code === "ReadOnly" ? HELD : "Source control could not read this folder.";
}

/** WB36 then LF34: none while main takes no git write; ask until the owner allowed edits here. */
export function writeControls(mainWrites: boolean, allowEdits: boolean | undefined): "none" | "ask" | "shown" {
  if (!mainWrites) return "none";
  return allowEdits === true ? "shown" : "ask";
}

export const WRITE_HELD_NOTE = HELD;
const MAX_COMMIT_BYTES = 8 * 1024;

/** Main's own WB34 checks, run first so the person reads why instead of a refusal. */
export function commitMessageProblem(message: string): string | null {
  if (message.trim() === "") return "Write a commit message first.";
  if (message.includes("\0")) return "The message holds a character git cannot take.";
  if (new TextEncoder().encode(message).length > MAX_COMMIT_BYTES) return "The message is longer than 8 KiB.";
  return null;
}

export type DiffLine = { text: string; kind: "add" | "del" | "hunk" | "meta" | "context" };

const MAX_DIFF_LINES = 5000;
const HEADER = /^(diff |index |--- |\+\+\+ |new file|deleted file|old mode|new mode|similarity|rename |Binary files)/;

function kindOf(line: string): DiffLine["kind"] {
  if (HEADER.test(line)) return "meta";
  if (line.startsWith("@@")) return "hunk";
  if (line.startsWith("+")) return "add";
  if (line.startsWith("-")) return "del";
  return "context";
}

// Caveat: a line inside a hunk that itself starts with "--- " or "+++ " reads as a header and is shown
// uncoloured; and past MAX_DIFF_LINES the rest is not drawn at all (main already caps the text at 4 MiB).
export function diffLines(text: string): DiffLine[] {
  if (text === "") return [];
  const raw = text.endsWith("\n") ? text.slice(0, -1).split("\n") : text.split("\n");
  const lines = raw.slice(0, MAX_DIFF_LINES).map((line) => ({ text: line, kind: kindOf(line) }));
  if (raw.length > MAX_DIFF_LINES) lines.push({ text: `… ${raw.length - MAX_DIFF_LINES} more lines not shown`, kind: "meta" });
  return lines;
}
