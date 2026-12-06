/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LauncherChangeCard.tsx                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The only path from an AI answer to a launcher write (rulings HC37, HC40, HC43):
// the card shows the exact checked payload and the drops, and only Apply writes.

import React, { useState } from "react";
import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import type { LauncherChange } from "../model/launcher/launcherChange";
import { applyLauncherChange } from "../model/launcher/launcherPrefsStore";

const BUTTON = "rounded-md px-3 py-1.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-accent)] disabled:opacity-50";

const isEmpty = (change: LauncherChange): boolean => change.aliases.length + change.quicklinks.length + change.workflows.length === 0;

export const LauncherChangeCard: React.FC<{ change: LauncherChange; notices: readonly string[] }> = ({ change, notices }) => {
  const [state, setState] = useState<"open" | "applying" | "closed">("open");
  if (state === "closed") return null;
  async function apply(): Promise<void> {
    setState("applying");
    const left = await applyLauncherChange(change);
    useToastStore.getState().push(left.length > 0
      ? { kind: "warning", title: "Launcher change applied in part", description: left.join(" ") }
      : { kind: "success", title: "Launcher change applied" });
    setState("closed");
  }
  return (
    <section aria-label="Proposed launcher change" data-testid="launcher-change-card" className="flex flex-col gap-2 rounded-md border border-[var(--osio-border-default)] p-3">
      <h3 className="text-sm font-medium text-[var(--osio-fg-default)]">Proposed launcher change</h3>
      <pre data-testid="launcher-change-payload" className="max-h-48 overflow-auto rounded-sm bg-[var(--osio-bg-surface)] p-2 text-xs text-[var(--osio-fg-default)]">{JSON.stringify(change, null, 2)}</pre>
      {notices.length > 0 && (
        <ul className="list-disc pl-5 text-xs text-[var(--osio-fg-muted)]">
          {notices.map((notice, index) => <li key={`${index}:${notice}`}>{notice}</li>)}
        </ul>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setState("closed")} className={`${BUTTON} text-[var(--osio-fg-default)] hover:bg-[var(--osio-bg-hover)]`}>Discard</button>
        <button type="button" disabled={state !== "open" || isEmpty(change)} onClick={() => void apply()} className={`${BUTTON} bg-[var(--osio-accent)] text-[var(--osio-accent-fg)] hover:opacity-90`}>Apply</button>
      </div>
    </section>
  );
};
