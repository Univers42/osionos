/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   editedAge.ts                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 01:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 01:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

const MINUTE_IN_MS = 60_000;
const HOUR_IN_MS = 3_600_000;
const DAY_IN_MS = 86_400_000;

/** How long ago `updatedAt` was: "just now", "5 min ago", "3 days ago", or "recently" when unknown. */
export function formatEditedAgo(updatedAt: string | undefined, now: number): string {
  if (!updatedAt) return 'recently';
  const elapsed = Math.max(0, now - new Date(updatedAt).getTime());
  if (Number.isNaN(elapsed)) return 'recently';
  if (elapsed < MINUTE_IN_MS) return 'just now';
  if (elapsed < HOUR_IN_MS) {
    const minutes = Math.floor(elapsed / MINUTE_IN_MS);
    return `${minutes} min ago`;
  }
  if (elapsed < DAY_IN_MS) {
    const hours = Math.floor(elapsed / HOUR_IN_MS);
    return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  }
  const days = Math.floor(elapsed / DAY_IN_MS);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

export function formatEditedLabel(updatedAt: string | undefined, now: number): string {
  // Live rows use the Unix epoch when the source has no edit timestamp.
  const edited = updatedAt ? Date.parse(updatedAt) : 0;
  if (!Number.isFinite(edited) || edited === 0) return '';
  return `Edited ${formatEditedAgo(updatedAt, now)}`;
}
