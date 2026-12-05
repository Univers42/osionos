/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   intentChoices.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// How each starter kit is offered, in display order: the intent modal and the
// welcome screen's starter cards read the same list.

import { Briefcase, GraduationCap, Heart, type LucideIcon } from "lucide-react";

import type { WorkspaceIntent } from "./starterKits";

export interface IntentChoice {
  key: WorkspaceIntent;
  Icon: LucideIcon;
  title: string;
  desc: string;
}

export const INTENT_CHOICES: readonly IntentChoice[] = [
  { key: "work", Icon: Briefcase, title: "For work", desc: "Track projects, company goals, meeting notes" },
  { key: "personal", Icon: Heart, title: "For personal life", desc: "Write better, think more clearly, stay organized" },
  { key: "school", Icon: GraduationCap, title: "For school", desc: "Keep notes, research, and tasks in one place" },
];

/** The kits stand in for Recent while nothing was visited, and only then. */
export function starterCardsFor(recentCount: number): readonly IntentChoice[] {
  return recentCount === 0 ? INTENT_CHOICES : [];
}
