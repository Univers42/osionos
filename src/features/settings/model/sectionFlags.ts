/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   sectionFlags.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The settings sections that exist only while the bridge serves them. The nav and the view
// follow every one through a single hook, so a section added here needs no other call site.

import { appApprovals } from "@/features/marketplace/model/appApprovalsFlag";

import { refreshH6Attach, useH6AttachServed } from "./databaseAttachFlag";

/** Re-render when a flagged section appears or goes; asks the bridge once on mount. */
export function useSectionFlags(): void {
  useH6AttachServed();
  appApprovals.useServed();
}

/** Ask the bridge about every flagged section, for a reader that then lists them once. */
export async function refreshSectionFlags(): Promise<void> {
  await Promise.all([refreshH6Attach(), appApprovals.refresh()]);
}
