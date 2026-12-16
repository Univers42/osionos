/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appDrop.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// From a drop on a list of apps to the address it names (Apps OS S3, groot ADR 0119 AO41–AO45).
// On the desktop a dropped file is read by main, which gets its path and gives back an address
// and a name only; in a browser the page reads the file itself. Nothing dropped is fetched or
// run: the owner still confirms the add in the sheet.

import { DROP_LIMITS, parseDroppedFile, parseDroppedText, type DroppedApp } from "./droppedApp";

export interface AppDropBridge {
  /** Main reads the shortcut at this file's path (regular file, at most 64 KiB, no link followed). */
  read(file: File): Promise<unknown>;
}

type DropScope = { osionosDesktop?: { appDrop?: AppDropBridge } };
type DropTransfer = { readonly types: readonly string[]; readonly files: ArrayLike<File>; getData(format: string): string };

/** What a drop carries, taken while the event is live: a browser empties it right after. */
export interface AppDropPayload {
  file: File | null;
  text: string;
}

/** Whether a drag is a file or a link, the only things a list of apps takes. */
export const carriesAppDrop = (types: readonly string[]): boolean => types.includes("Files") || types.includes("text/uri-list");

/** The effect the drop asks for. The browser fires no drop when the source does not offer the
 *  effect asked for, so a source that offers copy only (measured: no drop event with "link") is
 *  asked for a copy; every source that can link is asked for a link. */
export function dropEffectFor(effectAllowed: string): "link" | "copy" {
  return /^(copy|copyMove)$/.test(effectAllowed) ? "copy" : "link";
}

export function appDropPayload(transfer: DropTransfer): AppDropPayload {
  return { file: transfer.files[0] ?? null, text: transfer.getData("text/uri-list") || transfer.getData("text/plain") };
}

const fromMain = (answer: unknown): DroppedApp => {
  const seen = answer as { ok?: unknown; url?: unknown; name?: unknown; reason?: unknown } | null;
  if (seen?.ok === true && typeof seen.url === "string") {
    const parsed = parseDroppedText(seen.url);
    return parsed.ok && typeof seen.name === "string" && seen.name ? { ...parsed, name: seen.name } : parsed;
  }
  const reason = seen?.reason;
  return { ok: false, reason: reason === "too_large" || reason === "not_a_link" || reason === "no_address" || reason === "bad_address" ? reason : "unsupported" };
};

/** The app a drop names, or why it names none. Never rejects. */
export async function readAppDrop({ file, text }: AppDropPayload, scope: DropScope = globalThis as DropScope): Promise<DroppedApp> {
  try {
    if (!file) return parseDroppedText(text);
    const bridge = scope.osionosDesktop?.appDrop;
    if (bridge) return fromMain(await bridge.read(file));
    if (file.size > DROP_LIMITS.bytes) return { ok: false, reason: "too_large" };
    return parseDroppedFile(file.name, new Uint8Array(await file.arrayBuffer()));
  } catch {
    return { ok: false, reason: "unsupported" };
  }
}
