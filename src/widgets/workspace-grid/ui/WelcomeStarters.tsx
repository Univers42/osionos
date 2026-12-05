/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   WelcomeStarters.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The starter kits as cards, where Recent goes while nothing was visited: a new
// user's first step, one click away. A card adds the kit's pages to this
// workspace and opens the first; it is always in place, never a popup.

import React from "react";

import { useToastStore } from "@/shared/ui";
import type { IntentChoice } from "@/features/workspace-onboarding/model/intentChoices";
import { seedWorkspaceWithIntent, useWorkspaceOnboarding } from "@/features/workspace-onboarding/model/useWorkspaceOnboarding";

interface WelcomeStartersProps {
  cards: readonly IntentChoice[];
  workspaceId: string;
  headingClass: string;
}

export const WelcomeStarters: React.FC<WelcomeStartersProps> = ({ cards, workspaceId, headingClass }) => {
  const busy = useWorkspaceOnboarding((state) => state.busy);
  const headingId = React.useId();

  const start = async (card: IntentChoice): Promise<void> => {
    if (await seedWorkspaceWithIntent(card.key, workspaceId)) return;
    useToastStore.getState().push({ kind: "error", title: "Couldn't add the starter pages — try again" });
  };

  return (
    <section aria-labelledby={headingId} aria-busy={busy}>
      <h2 id={headingId} className={headingClass}>Start from a kit</h2>
      <ul className="flex flex-col gap-1">
        {cards.map((card) => (
          <li key={card.key}>
            <button
              type="button"
              disabled={busy}
              onClick={() => void start(card)}
              className="flex min-h-11 w-full items-center gap-3 rounded-[var(--osio-radius-control)] border border-[var(--osio-border-default)] px-3 py-2 text-left transition-colors duration-(--osio-dur-fast) ease-(--osio-ease-standard) hover:border-[var(--osio-accent)] hover:bg-[var(--osio-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-focus-ring-color)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="text-[var(--osio-accent)]"><card.Icon size={18} aria-hidden /></span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-[var(--osio-fg-default)]">{card.title}</span>
                <span className="block text-xs text-[var(--osio-fg-muted)]">{card.desc}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="mt-1 px-3 text-xs text-[var(--osio-fg-subtle)]">{busy ? "Adding the starter pages…" : ""}</p>
    </section>
  );
};
