/**
 * Host integrations handed to every embedded ObjectDatabase: the workspace's
 * known people (all signed-in accounts/colleagues) feed person cells, and
 * "+ Invite" opens the Discover/collab surface to connect with someone new.
 * The locked Mermaid renderer is handed over too: the kit draws a diagram only
 * through the host's renderer, never with one of its own (devil C108).
 * A dashboard widget's "Ask AI" quotes it into the Assistant, only with the
 * AI service (C424).
 * ponytail: collaborators = user-store sessions; widen to the people-directory
 * (bridge) roster when person cells need non-signed-in colleagues.
 */

import { useMemo } from "react";
import type { HostAdapters } from "@notion-db/object-database";

import { foreignUrlRules } from "@/shared/lib/embed/foreignFrame";
import { MermaidDiagram } from "@/shared/ui";
import { ProfilePhoto } from "@/shared/ui/atoms/ProfilePhoto";
import { useUserStore } from "@/features/auth";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import { collabTab } from "@/widgets/workspace-grid/model/layoutPersist";
import { isAiConfigured } from "@/features/ai/api/aiClient";
import { readAutofillLabels } from "./databaseAutofill";
import { dashboardAskAI } from "./dashboardAskAi";
import { runAppAction } from "@/features/app-actions/model/runAppAction";

/** The only template-create path: the app action owns the guard and the page. */
function applyTemplate(pageId: string): void {
  void runAppAction("template.apply", { templateId: pageId }, { mode: "live", trusted: true });
}

const FOREIGN_URLS = foreignUrlRules();

export function useDatabaseHostAdapters(): HostAdapters {
  const personas = useUserStore((s) => s.personas);
  return useMemo(
    () => ({
      collaborators: personas
        .filter((persona) => Boolean(persona.name))
        .map((persona) => ({ id: persona.id || persona.email, name: persona.name })),
      onInvitePerson: () => {
        useWorkspaceLayout.getState().openTab(collabTab());
      },
      // A module-level component: the useMemo deps do not change.
      MermaidDiagram,
      // Feed avatars: stored bridge paths must point at the bridge, not the app origin.
      ProfilePhoto,
      // Read-only AI labels for an AI-filled select. The kit never writes them. Without an AI
      // service the kit offers no "AI sentiment" type: its column would stay "—" for good.
      autofill: isAiConfigured() ? { read: readAutofillLabels } : undefined,
      onAskAI: dashboardAskAI(isAiConfigured()),
      // Module-level function: the useMemo deps do not change.
      onUseTemplate: applyTemplate,
      // Module-level value: where this page runs does not change while it is open.
      foreignUrls: FOREIGN_URLS,
    }),
    [personas],
  );
}
