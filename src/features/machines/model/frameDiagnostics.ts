// What a desktop file frame may report of its open file's problems (ruling 2026-12-14 workbench,
// U2): a disk: model uri, which names a root id and a path inside it and nothing of the disk
// (LF25, WB23), and the language services' items as plain text. The app renders them as text, so
// the shape is all it checks; anything off the shape drops the whole message.

export const MAX_DIAGNOSTICS = 500;
export const MAX_MESSAGE = 1000;
const MAX_URI = 2048;
const MAX_SOURCE = 32;
const DISK_URI = /^disk:\/\/([A-Za-z0-9_-]{1,64})\/(.+)$/;

export type FrameDiagnostic = {
  severity: number;
  message: string;
  line: number;
  character: number;
  endLine?: number;
  endCharacter?: number;
  source?: string;
};

const isPosition = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;
const isOptionalPosition = (value: unknown) => value === undefined || isPosition(value);

function decodeSegment(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

const isPlainName = (name: string | null): boolean =>
  !!name && name !== "." && name !== ".." && !/[/\\\0]/.test(name);

/** The model uri the frame's own buildVPath gave its file, or false. */
export function isDiskModelUri(value: unknown): value is string {
  if (typeof value !== "string" || value.length > MAX_URI) return false;
  const match = DISK_URI.exec(value);
  return !!match && match[2].split("/").every((raw) => isPlainName(decodeSegment(raw)));
}

function readItem(value: unknown): FrameDiagnostic | null {
  if (typeof value !== "object" || value === null) return null;
  const { severity, message, line, character, endLine, endCharacter, source } = value as Record<string, unknown>;
  if (!Number.isInteger(severity) || (severity as number) < 1 || (severity as number) > 4) return null;
  if (typeof message !== "string" || message.length > MAX_MESSAGE) return null;
  if (!isPosition(line) || !isPosition(character) || !isOptionalPosition(endLine) || !isOptionalPosition(endCharacter)) return null;
  if (source !== undefined && (typeof source !== "string" || source.length > MAX_SOURCE)) return null;
  const item: FrameDiagnostic = { severity: severity as number, message, line, character };
  if (endLine !== undefined) item.endLine = endLine as number;
  if (endCharacter !== undefined) item.endCharacter = endCharacter as number;
  if (source !== undefined) item.source = source;
  return item;
}

/** Every item read, or null when the list is not one or any item is off the shape. */
export function readFrameDiagnostics(value: unknown): FrameDiagnostic[] | null {
  if (!Array.isArray(value) || value.length > MAX_DIAGNOSTICS) return null;
  const items: FrameDiagnostic[] = [];
  for (const one of value) {
    const item = readItem(one);
    if (!item) return null;
    items.push(item);
  }
  return items;
}
