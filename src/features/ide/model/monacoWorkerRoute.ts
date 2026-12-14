// Which worker Monaco gets for a label (MonacoEnvironment.getWorker's second argument). The labels
// are the ones Monaco 0.56's language services ask for (languages/features/*/register.js); a label
// no service owns — the core's "editorWorkerService" among them — gets the base editor worker.
export type MonacoWorkerKind = "json" | "typescript" | "css" | "html" | "editor";

const KIND_BY_LABEL = new Map<string, MonacoWorkerKind>([
  ["json", "json"],
  ["typescript", "typescript"],
  ["javascript", "typescript"],
  ["css", "css"],
  ["scss", "css"],
  ["less", "css"],
  ["html", "html"],
  ["handlebars", "html"],
  ["razor", "html"],
]);

export const workerKindFor = (label: string): MonacoWorkerKind => KIND_BY_LABEL.get(label) ?? "editor";
