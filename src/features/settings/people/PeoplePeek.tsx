/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   PeoplePeek.tsx                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/26 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/30 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/** The row peek (renderPage) for every People source. It is the single place
 *  CRUD happens: each button calls an existing client via peopleActions, then
 *  refreshes the view. Destructive actions arm a one-click confirm first.
 *  The same person card (presence, status, follow) backs PeopleHovercard, the
 *  light version that opens from a name in a list.
 *
 *  Caveat: the hovercard timers are fixed delays, so a very slow pointer can
 *  see the card close while crossing the gap between name and card; keyboard
 *  focus has no such delay. */

import React, { useEffect, useState } from "react";
import { Button, IconValueView, Input, Modal } from "@/shared/ui";
import { isVideoCoverSource } from "@/entities/page/ui/coverMedia";
import type { Page } from "@notion-db/object-database";
import { useUserStore } from "@/features/auth";
import { useWorkspaceMemberAttributesStore } from "@/store/settings";
import { validateName, validateValue } from "@/shared/lib/memberAttribute";
import { TypedConfirmModal } from "../ui/ConfirmModals";
import { isWorkspaceOwner } from "../model/workspaceOwnership";
import { CONTACT_SOURCE } from "./contactsSource";
import { CONTACT, DIR, GROUP, GUEST, MEMBER, type PeopleSourceKey } from "./peopleModel";
import {
  changeMemberRole, connectPerson, messagePerson, removeContact, removeMember, revokeGuest, transferOwnership,
} from "./peopleActions";
import { type InviteRole } from "./AcceptLinkModal";
import { useCanInviteMembers } from "./useCanInviteMembers";
import { ContactInvite } from "./PeopleContactInvite";
import { PersonCardBody } from "./PeopleHovercard";

export { PeopleHovercard, PresenceBadge } from "./PeopleHovercard";

interface PeekProps {
  source: PeopleSourceKey;
  page: Page;
  workspaceId: string;
  connect?: boolean;
  onClose: () => void;
  onChanged: () => void;
}

/** A destructive button that arms a confirm on first click. */
const ConfirmButton: React.FC<{ label: string; busyLabel?: string; onConfirm: () => Promise<unknown> }> = ({ label, onConfirm }) => {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Button tone="danger" disabled={busy} onClick={async () => {
      if (!armed) { setArmed(true); return; }
      setBusy(true);
      try { await onConfirm(); } finally { setBusy(false); }
    }}>{busy ? "…" : armed ? `Confirm ${label.toLowerCase()}` : label}</Button>
  );
};

const ROLE_CHOICES: InviteRole[] = ["admin", "member", "guest"];
const EMPTY_ATTRIBUTES: { name: string; value: string }[] = [];

export interface PersonSummary {
  id: string;
  name: string;
  headline?: string | null;
  avatar?: string | null;
}

export const PeoplePeek: React.FC<PeekProps> = ({ source, page, workspaceId, connect, onClose, onChanged }) => {
  const props = page.properties;
  const viewerId = useUserStore((state) => state.activeUserId);
  const workspace = useUserStore((state) =>
    [...(state.activeSession()?.privateWorkspaces ?? []), ...(state.activeSession()?.sharedWorkspaces ?? [])]
      .find((entry) => entry._id === workspaceId));
  const isViewerOwner = isWorkspaceOwner(workspace, viewerId);
  const isAdmin = isViewerOwner || workspace?.role === 'admin';
  const isSelf = page.id === viewerId;
  const canViewAttributes = source === 'members' && (isAdmin || isSelf);
  const canManageAttributes = source === 'members' && isAdmin;
  const canInvite = useCanInviteMembers(workspaceId, viewerId);
  const hydrateAttributes = useWorkspaceMemberAttributesStore((state) => state.hydrate);
  const attributes = useWorkspaceMemberAttributesStore((state) => state.data[`${workspaceId}:${page.id}`] ?? EMPTY_ATTRIBUTES);
  const attrLoading = useWorkspaceMemberAttributesStore((state) => state.loading[`${workspaceId}:${page.id}`] ?? false);
  const attrError = useWorkspaceMemberAttributesStore((state) => state.error[`${workspaceId}:${page.id}`] ?? null);
  const setAttribute = useWorkspaceMemberAttributesStore((state) => state.set);
  const removeAttribute = useWorkspaceMemberAttributesStore((state) => state.remove);
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrValue, setNewAttrValue] = useState('');
  const [attrFormError, setAttrFormError] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');

  useEffect(() => {
    if (!canViewAttributes) return;
    void hydrateAttributes(workspaceId, page.id);
  }, [canViewAttributes, hydrateAttributes, page.id, workspaceId]);
  const [confirmingTransfer, setConfirmingTransfer] = useState(false);
  const done = (work: Promise<unknown>) => { void work.then(() => onChanged()).finally(() => onClose()); };

  const title = String(
    props[CONTACT.name] ?? props[DIR.name] ?? props[GROUP.name] ?? props[GUEST.email] ?? props[MEMBER.name] ?? "—",
  );
  const subtitle = String(props[CONTACT.headline] ?? props[DIR.headline] ?? props[GROUP.kind] ?? props[GUEST.role] ?? props[MEMBER.role] ?? "");

  const personId = source === "contacts" ? String(props[CONTACT.peer] ?? "") : source === "directory" || source === "members" ? page.id : "";
  // Only a manual edge is a friendship the invite flow may act on (C653); the bridge
  // itself refuses everything else, so the colleague case explains instead of offering.
  const contactSource = String(props[CONTACT_SOURCE] ?? "manual");
  return (
    <Modal open onClose={onClose} size="sm" title={title}>
      <div className="p-6">
        <div className="flex items-center gap-3">
          {page.cover && !isVideoCoverSource(page.cover)
            ? <img src={page.cover} alt="" className="h-12 w-12 rounded-full object-cover" />
            : <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--osio-bg-subtle)] text-lg">{page.icon ? <IconValueView value={page.icon} size={18} /> : title.charAt(0).toUpperCase()}</div>}
          <div className="min-w-0">
            <div className="truncate text-base font-semibold text-[var(--osio-fg-default)]">{title}</div>
            {subtitle && <div className="truncate text-sm text-[var(--osio-fg-muted)]">{subtitle}</div>}
          </div>
        </div>

        {personId && <PersonCardBody person={{ id: personId, name: title }} />}

        {canViewAttributes && (
          <section className="mt-5 space-y-3" aria-labelledby="member-attributes-heading" data-member-attributes>
            <h4 id="member-attributes-heading" className="text-sm font-semibold" style={{ color: 'var(--osio-fg-default)' }}>Attributes</h4>
            {attrLoading && <p className="text-xs" style={{ color: 'var(--osio-fg-muted)' }}>Loading attributes…</p>}
            {attrError && <p role="alert" className="text-xs" style={{ color: 'var(--osio-danger)' }}>{attrError}</p>}
            {attributes.length === 0 && !attrLoading && (
              <p className="text-xs" style={{ color: 'var(--osio-fg-muted)' }}>No attributes.</p>
            )}
            <ul className="space-y-2">
              {attributes.map((attribute) => (
                <li key={attribute.name} className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium" style={{ color: 'var(--osio-fg-default)' }}>{attribute.name}</span>
                  <span className="text-sm" style={{ color: 'var(--osio-fg-muted)' }}>=</span>
                  {canManageAttributes && editingName === attribute.name ? (
                    <>
                      <Input name="attribute-value"
                        value={editingValue}
                        onChange={(event) => setEditingValue(event.target.value)}
                        aria-label={`Value for ${attribute.name}`}
                        className="min-w-0 flex-1"
                      />
                      <Button tone="primary" onClick={() => {
                        const error = validateValue(editingValue);
                        if (error) { setAttrFormError(error); return; }
                        setAttrFormError(null);
                        void setAttribute(workspaceId, page.id, attribute.name, editingValue).then(() => setEditingName(null));
                      }}>Save</Button>
                      <Button onClick={() => setEditingName(null)}>Cancel</Button>
                    </>
                  ) : (
                    <>
                      <span className="text-sm" style={{ color: 'var(--osio-fg-default)' }}>{attribute.value}</span>
                      {canManageAttributes && (
                        <>
                          <Button onClick={() => { setEditingName(attribute.name); setEditingValue(attribute.value); setAttrFormError(null); }}>Edit</Button>
                          <Button tone="danger" onClick={() => void removeAttribute(workspaceId, page.id, attribute.name)}>Remove</Button>
                        </>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
            {canManageAttributes && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Input name="new-attribute-name"
                    value={newAttrName}
                    onChange={(event) => setNewAttrName(event.target.value)}
                    placeholder="name"
                    aria-label="New attribute name"
                    className="min-w-0 flex-1"
                  />
                  <Input name="new-attribute-value"
                    value={newAttrValue}
                    onChange={(event) => setNewAttrValue(event.target.value)}
                    placeholder="value"
                    aria-label="New attribute value"
                    className="min-w-0 flex-1"
                  />
                  <Button tone="primary" onClick={() => {
                    const nameError = validateName(newAttrName);
                    const valueError = validateValue(newAttrValue);
                    if (nameError || valueError) { setAttrFormError(nameError ?? valueError); return; }
                    setAttrFormError(null);
                    void setAttribute(workspaceId, page.id, newAttrName.trim(), newAttrValue.trim()).then(() => {
                      setNewAttrName('');
                      setNewAttrValue('');
                    });
                  }}>Add</Button>
                </div>
                {attrFormError && <p role="alert" className="text-xs" style={{ color: 'var(--osio-danger)' }}>{attrFormError}</p>}
              </div>
            )}
          </section>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {source === "contacts" && (<>
            <Button tone="primary" onClick={() => done(messagePerson(String(props[CONTACT.peer] ?? ""), workspaceId))}>Message</Button>
            <ConfirmButton label="Remove contact" onConfirm={() => removeContact(page.id)} />
          </>)}

          {source === "directory" && connect && (
            <Button tone="primary" onClick={() => done(connectPerson(page.id))}>Connect</Button>
          )}

          {source === "guests" && (
            <ConfirmButton label="Revoke invite" onConfirm={() => revokeGuest(workspaceId, page.id)} />
          )}

          {source === "members" && (<>
            {ROLE_CHOICES.map((role) => (
              <Button key={role} tone={props[MEMBER.role] === role ? "primary" : "default"}
                onClick={() => done(changeMemberRole(workspaceId, page.id, role))}>{role}</Button>
            ))}
            {isViewerOwner && page.id !== viewerId && <Button tone="danger" onClick={() => setConfirmingTransfer(true)}>Transfer ownership</Button>}
            <ConfirmButton label="Remove member" onConfirm={() => removeMember(workspaceId, page.id)} />
          </>)}

          {source === "groups" && (
            <span className="text-sm text-[var(--osio-fg-muted)]">Your role: {String(props[GROUP.role] ?? "member")}</span>
          )}
        </div>

        {source === "contacts" && canInvite && (contactSource === "manual" ? (
          <ContactInvite workspaceId={workspaceId} personId={personId} name={title}
            workspaceName={workspace?.name ?? "your workspace"} canGrantAdmin={isViewerOwner}
            onInvited={() => { onChanged(); onClose(); }} />
        ) : (
          <p className="mt-3 text-sm text-osio-fg-muted">Only people you connected with yourself can be invited.</p>
        ))}
      </div>
      {confirmingTransfer && (
        <TypedConfirmModal title="Transfer ownership" message={`Type ${title} to make them the owner. You stay on as an admin.`} confirmText={title} danger
          actionLabel="Transfer ownership" onConfirm={() => transferOwnership(workspaceId, page.id).then(() => { onChanged(); onClose(); })}
          onClose={() => setConfirmingTransfer(false)} />
      )}
    </Modal>
  );
};
