/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   WorkspaceAppsPanel.tsx                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Settings → Apps (asap#281, ruling apps-os AO49-AO54): the apps members brought into this
// workspace. The owner and admins see every request and answer it; a member sees what is
// approved and can ask for one of their own apps. Reached only while the bridge serves
// `appApprovals`.
//
// A decision shows the moment it is clicked; if the bridge refuses it, the row goes back and
// the reason is shown above the list.

import React, { useEffect, useId, useMemo, useState } from "react";
import { AppWindow } from "lucide-react";

import type { PageEntry } from "@/entities/page";
import type { StaticPersona } from "@/entities/user";
import { readAppMeta } from "@/features/marketplace/model/appMeta";
import { customAppLink } from "@/features/marketplace/model/customApp";
import { useMarketplaceApps } from "@/features/marketplace/model/useMarketplaceApps";
import type { ApprovalDecision, ApprovalState, SharedApp } from "@/features/marketplace/model/workspaceApps";
import { useWorkspaceApps, workspaceAppsStore } from "@/features/marketplace/model/workspaceAppsApi";
import { memberLabel } from "@/features/settings/model/memberLabel";
import { DataTable, EmptyState, PanelStatus, Section, SettingRow } from "@/features/settings/ui/settingsKit";
import { Button, Select } from "@/shared/ui";
import { useWorkspaceMembersStore } from "@/store/settings";

const GROUPS: ReadonlyArray<{ state: ApprovalState; title: string; anchor?: string; empty: string }> = [
  { state: "pending", title: "Waiting for an answer", anchor: "app-requests", empty: "No app is waiting." },
  { state: "approved", title: "Approved", empty: "No app is approved here yet." },
  { state: "refused", title: "Refused", empty: "No app was refused." },
];

/** A display name per user id: the workspace roster's, else this device's own accounts. */
function useMemberNames(workspaceId: string, activeUserId: string, personas: readonly StaticPersona[]): (userId: string) => string {
  const members = useWorkspaceMembersStore((state) => state.data[workspaceId]);
  useEffect(() => {
    if (!useWorkspaceMembersStore.getState().data[workspaceId]) void useWorkspaceMembersStore.getState().hydrate(workspaceId, activeUserId);
  }, [workspaceId, activeUserId]);
  return useMemo(() => {
    const local = new Map(personas.map((persona) => [persona.id, persona.name]));
    const wire = new Map((members ?? []).map((member) => [member.userId, member.name]));
    return (userId: string) => {
      if (userId === activeUserId) return "you";
      const label = memberLabel(userId, local, wire.get(userId));
      return label === userId ? "a member" : label;
    };
  }, [members, personas, activeUserId]);
}

interface RowActions {
  canDecide: boolean;
  activeUserId: string;
  decide: (appId: string, decision: ApprovalDecision) => void;
  remove: (appId: string) => void;
}

function actionsFor(shared: SharedApp, { canDecide, activeUserId, decide, remove }: RowActions): React.ReactNode {
  const { _id: id, title } = shared.app;
  const mine = shared.requestedBy === activeUserId;
  return (
    <div key="actions" className="flex justify-end gap-2">
      {canDecide && shared.state !== "approved" ? <Button size="sm" tone="primary" aria-label={`Approve ${title}`} onClick={() => decide(id, "approve")}>Approve</Button> : null}
      {canDecide && shared.state !== "refused" ? <Button size="sm" tone="danger-subtle" aria-label={`Refuse ${title}`} onClick={() => decide(id, "refuse")}>Refuse</Button> : null}
      {canDecide || mine ? <Button size="sm" tone="ghost" aria-label={`Remove ${title} from this workspace`} onClick={() => remove(id)}>Remove</Button> : null}
    </div>
  );
}

function appCell(shared: SharedApp, nameOf: (userId: string) => string): React.ReactNode {
  const link = customAppLink(shared.app as PageEntry);
  return (
    <div key="app" className="min-w-0">
      <span className="block truncate font-medium">{shared.app.title}</span>
      <span className="block truncate text-xs">
        {link ? link.displayHost : "No address that can be opened"}
        {link?.isPrivate ? " · private network" : ""}
        {` · asked by ${nameOf(shared.requestedBy)}`}
      </span>
      {shared.addressChanged ? <span className="block text-xs text-osio-fg-muted">Its address changed after it was approved.</span> : null}
    </div>
  );
}

const ShareForm: React.FC<{ workspaceId: string; workspaceName: string; activeUserId: string; shared: readonly SharedApp[] }> = ({ workspaceId, workspaceName, activeUserId, shared }) => {
  const selectId = useId();
  const { apps } = useMarketplaceApps();
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState<string | null>(null);
  const mine = useMemo(() => {
    const here = new Set(shared.map((row) => row.app._id));
    return apps.filter((app) => readAppMeta(app).custom && (!app.ownerId || app.ownerId === activeUserId) && !here.has(app._id));
  }, [apps, shared, activeUserId]);
  const choice = mine.some((app) => app._id === picked) ? picked : mine[0]?._id ?? "";

  const share = async () => {
    const app = mine.find((candidate) => candidate._id === choice);
    if (!app) return;
    setBusy(true);
    const ok = await workspaceAppsStore.getState().share(workspaceId, app._id);
    setBusy(false);
    setAsked(ok ? `${app.title} is waiting for the owner or an admin of ${workspaceName}.` : null);
    setPicked("");
  };

  // The confirmation outlives the form: sharing the last app leaves nothing to pick, and its answer still shows.
  return (
    <>
      {mine.length === 0 ? (
        <SettingRow stack title="None of your own apps is left to share" description="Add an app from the Apps desktop or the marketplace panel first." />
      ) : (
        <SettingRow
          title={<label htmlFor={selectId}>One of your apps</label>}
          description="Members can open it once the owner or an admin approves it. It goes back to waiting if you change its address."
          action={
            <div className="flex items-center gap-2">
              <Select id={selectId} name="app-to-share" value={choice} disabled={busy} onChange={(event) => setPicked(event.target.value)}>
                {mine.map((app) => <option key={app._id} value={app._id}>{app.title}</option>)}
              </Select>
              <Button tone="primary" disabled={busy} onClick={() => void share()}>{busy ? "Sharing…" : "Share"}</Button>
            </div>
          }
        />
      )}
      <p role="status" className="text-sm text-osio-fg-muted">{asked ?? ""}</p>
    </>
  );
};

export const WorkspaceAppsPanel: React.FC<{ workspaceId?: string; workspaceName?: string; activeUserId: string; personas: StaticPersona[] }> = ({ workspaceId, workspaceName, activeUserId, personas }) => {
  const held = useWorkspaceApps(workspaceId);
  const nameOf = useMemberNames(workspaceId ?? "", activeUserId, personas);
  if (!workspaceId) return <EmptyState icon={<AppWindow size={16} />} title="Open a workspace first" hint="Apps are approved per workspace." />;

  const store = workspaceAppsStore.getState();
  const actions: RowActions = {
    canDecide: held.canDecide,
    activeUserId,
    decide: (appId, decision) => void store.decide(workspaceId, appId, decision, activeUserId),
    remove: (appId) => void store.remove(workspaceId, appId),
  };
  const groups = GROUPS.filter((group) => held.canDecide || group.state === "approved" || held.apps.some((row) => row.state === group.state));

  return (
    <div className="space-y-10">
      <PanelStatus status={held.status === "error" && held.apps.length === 0 ? "error" : held.status === "loading" ? "loading" : "ready"} error={held.message} onRetry={() => void store.load(workspaceId)}>
        <p role="alert" className="text-sm text-osio-danger">{held.status === "ready" ? held.message ?? "" : ""}</p>
        {groups.map((group) => (
          <Section key={group.state} title={group.title} anchor={group.anchor}>
            <DataTable
              headers={["App", ""]}
              rows={held.apps.filter((row) => row.state === group.state).map((row) => [appCell(row, nameOf), actionsFor(row, actions)])}
              empty={<EmptyState icon={<AppWindow size={16} />} title={group.empty} />}
            />
          </Section>
        ))}
        {held.nextCursor ? <Button tone="ghost" onClick={() => void store.loadMore(workspaceId)}>Show more</Button> : null}
      </PanelStatus>
      <Section title="Share an app" anchor="share-app" description={`Bring one of your own apps into ${workspaceName ?? "this workspace"}.`}>
        <ShareForm workspaceId={workspaceId} workspaceName={workspaceName ?? "this workspace"} activeUserId={activeUserId} shared={held.apps} />
      </Section>
    </div>
  );
};
