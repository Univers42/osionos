/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   fileWritable.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Whether the OS lets this file be changed, asked of the provider's stat and kept current, so the
// editor shows read-only before a save is refused (os-permissions ruling P2, FP11/FP12). The stat is
// display only: main still refuses the save itself, and a stat gone stale meets that refusal with the
// buffer kept. The arm gate (armGate.ts) decides on top; editorLock combines the two, the OS winning.
// Caveat: the answer is only as fresh as the last stat. A chmod between re-stats (load, watch, focus,
// refusal) shows the old lock until the next one, and a failed stat keeps the last answer instead of
// guessing. Main's refusal at save is the backstop, so a stale "writable" still cannot overwrite.
import React from "react";

import { isFsError } from "../features/ide/vfs/errors";
import type { DiskProvider } from "../features/ide/vfs/diskProvider";
import { pathOf } from "./fileLoad";
import type { EditorArm } from "./editorArm";
import type { DiskFile } from "./fileKeys";

export const OS_READ_ONLY_MESSAGE = "Your system does not let you change this file.";
const ARM_MESSAGE = "Click in the file to edit it.";
const COVER_MESSAGE = "Something is covering this file.";

export type EditorLock = { readOnly: boolean; message: string };

/** The editor's lock from the OS answer and the arm gate: the OS wins and keeps its own message. */
export function editorLock({ osReadOnly, phase }: { osReadOnly: boolean } & Pick<EditorArm, "phase">): EditorLock {
  if (osReadOnly) return { readOnly: true, message: OS_READ_ONLY_MESSAGE };
  if (phase === "cover") return { readOnly: true, message: COVER_MESSAGE };
  return { readOnly: phase !== "ARMED", message: ARM_MESSAGE };
}

/** The read-only answer after a stat; a stat that failed (null) keeps the last answer. */
export function osReadOnlyAfter(last: boolean, answer: { readOnly: boolean } | null): boolean {
  return answer === null ? last : answer.readOnly;
}

/** True when a refused save is the OS refusing (detail `os`): the stat is stale, ask it again. */
export function isOsRefusal(error: unknown): boolean {
  return isFsError(error) && error.detail === "os" && (error.code === "PermissionDenied" || error.code === "ReadOnly");
}

type OsView = { addEventListener(type: "focus", run: () => void): void; removeEventListener(type: "focus", run: () => void): void };

export interface OsWatchDeps {
  stat(): Promise<{ readOnly: boolean }>;
  view: OsView;
  onChange(osReadOnly: boolean): void;
}

export interface OsWatch {
  refresh(): void;
  refused(error: unknown): void;
  stop(): void;
}

/** Follows the OS answer: a stat on demand, on window focus, and after an OS refusal. The answer stops following. */
export function watchOsReadOnly({ stat, view, onChange }: OsWatchDeps): OsWatch {
  let last = false;
  let live = true;
  // A focus and a watch change can ask twice at once: only the newest ask may answer, or a stat
  // taken before a chmod lands after the one taken after it and locks the tab again.
  let asked = 0;
  const apply = (answer: { readOnly: boolean } | null) => {
    const next = osReadOnlyAfter(last, answer);
    if (next === last) return;
    last = next;
    onChange(next);
  };
  const refresh = () => {
    const ask = ++asked;
    void stat().then(
      (answer) => { if (live && ask === asked) apply(answer); },
      () => { if (live && ask === asked) apply(null); },
    );
  };
  const onFocus = () => refresh();
  view.addEventListener("focus", onFocus);
  return {
    refresh,
    refused: (error) => { if (isOsRefusal(error)) refresh(); },
    stop: () => { live = false; view.removeEventListener("focus", onFocus); },
  };
}

export type OsReadOnly = { osReadOnly: boolean; refresh(): void; refused(error: unknown): void };

/** The OS read-only answer for one open file, re-statted on load, on a watch change, on focus and after an OS refusal. */
export function useOsReadOnly(provider: DiskProvider, file: DiskFile): OsReadOnly {
  const [osReadOnly, setOsReadOnly] = React.useState(false);
  const watchRef = React.useRef<OsWatch | null>(null);
  React.useEffect(() => {
    const watch = watchOsReadOnly({ stat: () => provider.stat(pathOf(file)), view: window, onChange: setOsReadOnly });
    watchRef.current = watch;
    watch.refresh();
    return () => { watch.stop(); watchRef.current = null; };
  }, [provider, file]);
  const refresh = React.useCallback(() => { watchRef.current?.refresh(); }, []);
  const refused = React.useCallback((error: unknown) => { watchRef.current?.refused(error); }, []);
  return { osReadOnly, refresh, refused };
}
