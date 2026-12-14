/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   recordWorkspace.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 15:10:57 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 15:10:57 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Choose which workspace holds the in-memory projection of a database row.
 * When the active page lives in a files-edition folder workspace, its workspaceId
 * is absent from the session's PageAccessContext, so `pageById` (canReadPage)
 * would filter out a projection filed under it; pick the first candidate the
 * context can read, falling back to the legacy order when neither is readable
 * or no context exists.
 */
export function selectReadableRecordWorkspace(
  activePageWorkspaceId: string | null | undefined,
  activeWorkspaceId: string | null | undefined,
  readableWorkspaceIds: readonly string[] | null | undefined,
): string | undefined {
  const candidates = [activePageWorkspaceId, activeWorkspaceId];
  if (readableWorkspaceIds) {
    const readable = candidates.find(
      (id): id is string => typeof id === 'string' && readableWorkspaceIds.includes(id),
    );
    if (readable) return readable;
  }
  return activePageWorkspaceId ?? activeWorkspaceId ?? undefined;
}
