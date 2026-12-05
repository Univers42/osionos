/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useWorkspaceOnboarding.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/07/12 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/07/12 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { create } from "zustand";
import { useUserStore } from "@/features/auth";
import { useProfessionStore } from "@/features/professions/model/useProfessionStore";
import { usePageStore } from "@/store/usePageStore";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import { calendarAppUrl } from "@/shared/config/appUrls";
import { calendarTab } from "@/widgets/workspace-grid/model/layoutPersist";
import { STARTER_KITS, type WorkspaceIntent } from "./starterKits";

interface OnboardingState {
  open: boolean;
  busy: boolean;
  setOpen: (open: boolean) => void;
}

export const useWorkspaceOnboarding = create<OnboardingState>((set) => ({
  open: false,
  busy: false,
  setOpen: (open) => set({ open }),
}));

function toSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "workspace";
}

async function seedStarterPages(intent: WorkspaceIntent, workspaceId: string, jwt: string): Promise<{ id: string; title: string } | null> {
  const store = usePageStore.getState();
  let first: { id: string; title: string } | null = null;
  for (const page of STARTER_KITS[intent].pages) {
    const created = await store.addPage(workspaceId, page.title, jwt, undefined, { icon: page.icon, content: page.content });
    if (created && !first) first = { id: created._id, title: page.title };
  }
  return first;
}

/** The profession picker opens for a member who has not picked one yet. The server
 *  knows the answer; a member who already has one is never asked again. */
async function offerProfession(): Promise<void> {
  await useProfessionStore.getState().hydrate();
  if (useProfessionStore.getState().profession) return;
  useProfessionStore.getState().setOpen(true);
}

/** Create a workspace for `intent`, seed its per-intent starter pages, open the
 *  first one (+ the Calendar tab). Returns false if creation failed. */
export async function createWorkspaceWithIntent(intent: WorkspaceIntent): Promise<boolean> {
  useWorkspaceOnboarding.setState({ busy: true });
  try {
    const kit = STARTER_KITS[intent];
    const workspace = await useUserStore.getState().createWorkspace(kit.defaultName, toSlug(kit.defaultName));
    if (!workspace) return false;
    usePageStore.getState().clearWorkspace(workspace._id);
    await seedAndOpen(intent, workspace._id);
    return true;
  } finally {
    useWorkspaceOnboarding.setState({ busy: false, open: false });
  }
}

/** Seed the kit's pages, open the first (+ the Calendar tab), then offer the profession
 *  picker. False when no page could be saved. */
async function seedAndOpen(intent: WorkspaceIntent, workspaceId: string): Promise<boolean> {
  const jwt = useUserStore.getState().activeSession()?.accessToken ?? "";
  const first = await seedStarterPages(intent, workspaceId, jwt);
  if (STARTER_KITS[intent].withCalendar && calendarAppUrl() !== "") useWorkspaceLayout.getState().openTab(calendarTab());
  if (first) usePageStore.getState().openPage({ id: first.id, workspaceId, kind: "page", title: first.title });
  await offerProfession();
  return first !== null;
}

/** Start an existing workspace from a kit: the welcome screen's starter cards. Adds pages,
 *  never removes any. */
export async function seedWorkspaceWithIntent(intent: WorkspaceIntent, workspaceId: string): Promise<boolean> {
  useWorkspaceOnboarding.setState({ busy: true });
  try {
    return await seedAndOpen(intent, workspaceId);
  } finally {
    useWorkspaceOnboarding.setState({ busy: false });
  }
}
