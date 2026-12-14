// The Problems of files from this computer, as the app holds them (ruling 2026-12-14 workbench,
// U2): one report per file frame, published to the Problems store under the file's disk: uri. The
// uri names a root id and a path inside it, never where the root is on the disk (WB23).
import { useDiagnosticsStore, type IdeDiagnostic } from "@/features/ide/model/diagnosticsStore";
import { useIdeRevealBus } from "@/features/ide/model/ideRevealBus";
import type { ProblemTarget } from "@/features/ide/model/problemTarget";
import { isDiskModelUri, type FrameDiagnostic } from "./frameDiagnostics";
import { fileTabPageId, openMachineFile } from "./machineFileTab";

type Report = { key: string; uri: string; machine?: string; items: IdeDiagnostic[] };
/** `stale`: a parked frame's last checked items, kept rather than cleared (WB48). */
export type FileReport = { key: string; uri: string; machine?: string; items: readonly FrameDiagnostic[]; stale?: true };

// Insertion order is report order, so the last entry for a uri is its newest report.
const reports = new Map<symbol, Report>();

const newestFor = (uri: string): Report | undefined => [...reports.values()].reverse().find((report) => report.uri === uri);
const publish = (uri: string): void => useDiagnosticsStore.getState().setForUri(uri, newestFor(uri)?.items ?? []);

// Caveat: a file open in two panes has two buffers; the store shows the newest pane's problems
// only, so a pane's own unsaved typos can hide behind the other's report until it reports again.
export function reportFileDiagnostics(frame: symbol, { key, uri, machine, items, stale }: FileReport): void {
  if (!isDiskModelUri(uri)) return;
  const before = reports.get(frame);
  reports.delete(frame);
  if (items.length > 0) reports.set(frame, { key, uri, items: items.map((found) => ({ uri, ...found, ...(stale ? { stale } : {}) })), ...(machine ? { machine } : {}) });
  publish(uri);
  if (before && before.uri !== uri) publish(before.uri);
}

export function dropFileDiagnostics(frame: symbol): void {
  const before = reports.get(frame);
  reports.delete(frame);
  if (before) publish(before.uri);
}

const decodedPathOf = (uri: string): string => uri.slice(uri.indexOf("/", "disk://".length) + 1).split("/").map(decodeURIComponent).join("/");

/** The open file a disk: uri's problems came from, or null once no frame reports it. */
export function fileProblemTarget(uri: string): ProblemTarget | null {
  const report = newestFor(uri);
  if (!report) return null;
  const detail = decodedPathOf(uri);
  const label = detail.slice(detail.lastIndexOf("/") + 1);
  return {
    label,
    detail,
    open: (at) => {
      openMachineFile(report.key, label, report.machine);
      if (at) useIdeRevealBus.getState().request({ pageId: fileTabPageId(report.key), line: at.line + 1, col: at.character + 1 });
    },
  };
}
