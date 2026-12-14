// A file frame's Monaco markers as the Problems store holds them (ruling 2026-12-14 workbench, U2):
// only the language services' own markers, LSP severities, 0-based positions, within the caps the
// app's reader enforces. Kept free of Monaco so it is testable on its own.
import { MAX_DIAGNOSTICS, MAX_MESSAGE, type FrameDiagnostic } from "@/features/machines/model/frameDiagnostics";

export type MarkerLike = {
  owner: string;
  severity: number;
  message: string;
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
  source?: string;
};

const SERVICE_OWNERS = new Set(["typescript", "javascript", "json", "css", "scss", "less", "html"]);
// Monaco MarkerSeverity Error 8, Warning 4, Info 2, Hint 1 → LSP 1..4.
const LSP_SEVERITY = new Map([[8, 1], [4, 2], [2, 3], [1, 4]]);

// Caveat: these extensions share a mode with a service that does not speak them (indented Sass
// goes to scss, JSON5 to json), so every line would be a false error. They get no Problems at all,
// which also hides a real error in them.
const UNCHECKED_EXTENSIONS = new Set(["sass", "json5"]);

export const isCheckedFile = (name: string): boolean =>
  !UNCHECKED_EXTENSIONS.has(name.slice(name.lastIndexOf(".") + 1).toLowerCase());

/** The most severe first, so a file past the cap keeps its errors. */
export function markersToItems(markers: readonly MarkerLike[]): FrameDiagnostic[] {
  const items: FrameDiagnostic[] = [];
  for (const marker of markers) {
    const severity = LSP_SEVERITY.get(marker.severity);
    if (!severity || !SERVICE_OWNERS.has(marker.owner)) continue;
    const item: FrameDiagnostic = {
      severity,
      message: marker.message.slice(0, MAX_MESSAGE),
      line: marker.startLineNumber - 1,
      character: marker.startColumn - 1,
      endLine: marker.endLineNumber - 1,
      endCharacter: marker.endColumn - 1,
    };
    if (marker.source) item.source = marker.source.slice(0, 32);
    items.push(item);
  }
  return items.sort((a, b) => a.severity - b.severity).slice(0, MAX_DIAGNOSTICS);
}
