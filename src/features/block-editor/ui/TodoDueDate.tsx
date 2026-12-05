/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   TodoDueDate.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/07/12 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/07/12 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useState } from "react";
import { CalendarClock, CalendarPlus } from "lucide-react";
import { cx } from "@osionos/ui/shared/classNames";
import { toDateKey, todayKey } from "@/shared/lib/date/dateKey";

function formatDue(dueKey: string): string {
  const date = new Date(`${dueKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dueKey;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** A due-date chip on a to_do block. Native <input type="date"> (no picker lib);
 *  the value is written back as YYYY-MM-DD into block.dueAt → osionos_tasks.
 *  It is READ through toDateKey: osionos_tasks.due_at is a timestamptz, so a due
 *  date that has round-tripped through the bridge comes back as a full timestamp
 *  the date input would refuse. */
export const TodoDueDate: React.FC<{ dueAt?: string; checked?: boolean; onChange: (dueAt: string | undefined) => void }> = ({ dueAt, checked, onChange }) => {
  const [editing, setEditing] = useState(false);
  const dueKey = toDateKey(dueAt);

  if (editing) {
    return (
      <input name="due-date"
        type="date"
        autoFocus
        defaultValue={dueKey}
        onChange={(event) => onChange(event.target.value || undefined)}
        onBlur={() => setEditing(false)}
        onKeyDown={(event) => { if (event.key === "Enter" || event.key === "Escape") setEditing(false); }}
        className="mt-[3px] min-w-0 max-w-full shrink rounded-xs border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] px-1.5 py-0.5 text-xs text-[var(--osio-fg-default)]"
      />
    );
  }

  if (!dueKey) {
    // Floating affordance — absolute so it consumes ZERO layout space (no offset
    // between checkboxes); appears on row hover, pinned to the row's right edge.
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label="Add date"
        title="Add date"
        className="absolute right-1 top-0.5 inline-flex h-6 w-6 min-h-[24px] min-w-[24px] shrink-0 items-center justify-center rounded-xs text-[var(--osio-fg-subtle)] osio-reveal opacity-0 transition-opacity duration-(--osio-dur-fast) hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)] group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-focus-ring-color)]"
      >
        <CalendarPlus size={14} aria-hidden />
      </button>
    );
  }

  const overdue = !checked && dueKey < todayKey();
  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      aria-label={`Due ${formatDue(dueKey)} — change date`}
      title="Change due date"
      className={cx(
        "mt-[3px] inline-flex min-h-[24px] min-w-0 max-w-full items-center gap-1 rounded-xs px-1.5 py-0.5 text-xs hover:bg-[var(--osio-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-focus-ring-color)]",
        overdue ? "text-[var(--osio-danger)]" : "text-[var(--osio-fg-muted)]",
      )}
    >
      <CalendarClock size={12} aria-hidden className="shrink-0" />
      <span className="min-w-0 truncate">{formatDue(dueKey)}</span>
    </button>
  );
};
