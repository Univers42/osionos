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
};

export function refusalCopy(error: unknown): string {
  const why = isFsError(error) ? error.detail : undefined;
  return (why && WHY_COPY[why]) || "Source control could not read this folder.";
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
