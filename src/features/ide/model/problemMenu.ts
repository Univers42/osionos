// A Problems row's right-click menu (asap #236): Go to Problem opens the file at the problem, Copy puts
// the whole problem on the clipboard as one line, Copy Message the message alone.
import type { ContextMenuItem } from "@/shared/ui/molecules/ContextMenu";

import type { IdeDiagnostic } from "./diagnosticsStore";
import type { ProblemTarget } from "./problemTarget";

export type ProblemItemId = "goTo" | "copy" | "copyMessage";

export const PROBLEM_ITEMS: readonly ContextMenuItem<ProblemItemId>[] = Object.freeze([
  { id: "goTo", label: "Go to Problem", group: 0 },
  { id: "copy", label: "Copy", group: 1 },
  { id: "copyMessage", label: "Copy Message", group: 1 },
]);

export const PROBLEM_COPY_FAILED = "The problem could not be copied. Try again.";

// LSP DiagnosticSeverity: 1 error, 2 warning, 3 information, 4 hint.
const SEVERITY: Record<number, string> = { 1: "Error", 2: "Warning", 3: "Info", 4: "Hint" };

/** What Copy puts on the clipboard: the file, the 1-based line and column, the severity, the message, its source. */
export function problemLine(target: Pick<ProblemTarget, "detail">, problem: IdeDiagnostic): string {
  const source = problem.source ? ` (${problem.source})` : "";
  return `${target.detail}:${problem.line + 1}:${problem.character + 1} - ${SEVERITY[problem.severity] ?? "Info"}: ${problem.message}${source}`;
}

/** Runs one item; false when the clipboard refused a copy, so the panel can say so. */
export async function runProblemItem(
  id: ProblemItemId,
  target: Pick<ProblemTarget, "detail" | "open">,
  problem: IdeDiagnostic,
  clipboard: Pick<Clipboard, "writeText"> | undefined = globalThis.navigator?.clipboard,
): Promise<boolean> {
  if (id === "goTo") {
    target.open({ line: problem.line, character: problem.character });
    return true;
  }
  if (!clipboard) return false;
  return clipboard.writeText(id === "copy" ? problemLine(target, problem) : problem.message).then(() => true, () => false);
}
