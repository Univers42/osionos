/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   fileLoad.ts                                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Reading one file of a folder on this computer for its tab, and naming what went wrong, apart from
// the view so the tab's states stay one list.
import { detectContent, type Detected } from "../features/ide/vfs/detectContent";
import { decodeEditable, sha256Hex } from "../features/ide/vfs/diskBytes";
import type { DiskProvider } from "../features/ide/vfs/diskProvider";
import { DISK_SCHEME } from "../features/ide/vfs/diskProvider";
import { isFsError } from "../features/ide/vfs/errors";
import { collectBytes } from "../features/ide/vfs/bytes";
import { buildVPath } from "../features/ide/vfs/vpath";
import type { DiskFile } from "./fileKeys";

export type Loaded = { text: string; hash: string };
// A file the editor cannot edit as UTF-8 keeps its bytes, shown read-only as text or hex.
export type Bytes = { kind: "bytes"; bytes: Uint8Array; detected: Detected };
export type Load = { kind: "loading" } | { kind: "ready"; loaded: Loaded } | { kind: "missing" } | Bytes | { kind: "tooLarge" } | { kind: "interrupted" } | { kind: "failed" };

export const pathOf = (file: DiskFile) => buildVPath(DISK_SCHEME, file.root, file.rel.split("/"));

export const readBytes = async (provider: DiskProvider, file: DiskFile): Promise<Uint8Array> => collectBytes(await provider.read(pathOf(file)));

export async function readFile(provider: DiskProvider, file: DiskFile): Promise<Loaded | Bytes> {
  const bytes = await readBytes(provider, file);
  const detected = detectContent(bytes, file.rel);
  const text = detected.kind === "text" && detected.editable ? decodeEditable(bytes) : null;
  return text === null ? { kind: "bytes", bytes, detected } : { text, hash: await sha256Hex(bytes) };
}

export const isMissing = (error: unknown): boolean => isFsError(error) && error.code === "NotFound";

export function failureOf(error: unknown): Load {
  if (isFsError(error) && error.code === "NotFound") return { kind: "missing" };
  if (isFsError(error) && error.code === "TooLarge") return { kind: "tooLarge" };
  if (isFsError(error) && error.code === "Interrupted") return { kind: "interrupted" };
  return { kind: "failed" };
}
