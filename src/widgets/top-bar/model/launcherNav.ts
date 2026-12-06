/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherNav.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Where a key moves the launcher's active row. Rows are grouped into sections
// (contiguous runs of one label); Tab jumps between their first rows. Also the
// chord test every launcher key handler shares.

export interface LauncherSection {
  label: string;
  start: number;
  /** Exclusive. */
  end: number;
}

export function sectionsOf(labels: readonly string[]): LauncherSection[] {
  const sections: LauncherSection[] = [];
  labels.forEach((label, index) => {
    const last = sections.at(-1);
    if (last?.label === label) last.end = index + 1;
    else sections.push({ label, start: index, end: index + 1 });
  });
  return sections;
}

/** ⌘ (or Ctrl) with `key`, exactly the given Shift state, and no Alt. */
export function isModChord(
  event: { metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; key: string },
  key: string,
  shift: boolean,
): boolean {
  return (event.metaKey || event.ctrlKey) && !event.altKey && event.shiftKey === shift && event.key.toLowerCase() === key;
}

const wrap = (index: number, count: number) => (index + count) % count;

/** The next active index, -1 for an empty list, or null when the key is not a navigation key. */
export function nextActiveIndex(press: { key: string; shift: boolean }, current: number, sections: readonly LauncherSection[]): number | null {
  const count = sections.at(-1)?.end ?? 0;
  const keys = ["ArrowDown", "ArrowUp", "Home", "End", "Tab"];
  if (!keys.includes(press.key)) return null;
  if (count === 0) return -1;
  if (press.key === "ArrowDown") return wrap(current + 1, count);
  if (press.key === "ArrowUp") return wrap(current - 1, count);
  if (press.key === "Home") return 0;
  if (press.key === "End") return count - 1;
  const here = Math.max(0, sections.findIndex((section) => current >= section.start && current < section.end));
  return sections[wrap(here + (press.shift ? -1 : 1), sections.length)].start;
}
