// The Run panel's reading of main's task answers (groot ADR 0109 U4, ruling WB37-WB44): a run names
// a task by its root, its index in the list main sent and that list's hash, so the page never holds
// a command line to send (WB44); a refusal's why picks one fixed line. Import-free of React for its test.
import { TERMINAL_FULL_MESSAGE } from "../features/ide/model/localPty";
import { isFsError } from "../features/ide/vfs/errors";

export type TaskSource = "npm" | "make" | "tasks.json";
export type TaskEntry = { id: number; label: string; source: TaskSource; supported: boolean };
export type TaskList = { tasks: TaskEntry[]; listHash: string };
export type RunTaskRequest = { root: string; id: number; listHash: string };

export const RUN_MACHINE_NOTE = "Run works on folders of this computer.";

/** Built field by field: whatever else the caller holds about the task stays off the wire. */
export function runTaskRequest(root: string, id: number, listHash: string): RunTaskRequest {
  return { root, id, listHash };
}

const WHY_COPY: Record<string, string> = {
  "task-changed": "The folder's tasks changed since this list was read. Look at the list again before running one.",
  platform: "Running a task is not available on Windows yet.",
  "tasks-off": "Run is turned off in this build of ASAP Local.",
  "terminal-full": TERMINAL_FULL_MESSAGE,
  ticket: "The terminal for this task could not start.",
  busy: "Another question from ASAP is open. Answer it, then run the task again.",
  "unsafe-name": "This task holds a character ASAP will not type into a shell.",
  "too-large": "The file that defines this folder's tasks is too large to read.",
  machine: RUN_MACHINE_NOTE,
};

export function taskRefusalCopy(error: unknown): string {
  if (isFsError(error) && error.detail && WHY_COPY[error.detail]) return WHY_COPY[error.detail];
  return "The tasks of this folder could not be read.";
}

/** Main's own list, kept only when every row has the shape the panel draws. */
export function readTaskList(answer: Record<string, unknown>): TaskList | null {
  const { tasks, listHash } = answer;
  if (typeof listHash !== "string" || !Array.isArray(tasks)) return null;
  const valid = tasks.every((task: unknown) => {
    const row = task as Partial<TaskEntry> | null;
    return row !== null && typeof row === "object" && Number.isSafeInteger(row.id) && typeof row.label === "string"
      && (row.source === "npm" || row.source === "make" || row.source === "tasks.json") && typeof row.supported === "boolean";
  });
  return valid ? { tasks: tasks as TaskEntry[], listHash } : null;
}

/** A started run shows the terminal dock: hidden, the view never sizes the new tab, so its shell never starts (WB43). */
export function startedRunNotice(answer: Record<string, unknown>, label: string, showTerminal: () => void): string | null {
  if (answer.ran !== true) return null;
  showTerminal();
  return `“${label}” started in a new terminal tab.`;
}
