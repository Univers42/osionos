import React, { useState } from "react";
import { Button } from "@/shared/ui";
import { useToastStore } from "@osionos/ui/primitives";
import { inviteContact } from "./peopleActions";
import { AcceptLinkModal, InviteError, InviteRoleSelect, type InviteRole } from "./AcceptLinkModal";

/** The manual-contact invite (C653): reveal a role picker, send, then the one-time link.
 *  The bridge is the gate — a refusal (not_connected, already_member…) shows its message
 *  inline; the accept link exists only now, so it is shown the moment it arrives. */
export const ContactInvite: React.FC<{
  workspaceId: string;
  personId: string;
  name: string;
  workspaceName: string;
  /** Only the workspace owner may offer the admin role — same check as transfer below. */
  canGrantAdmin: boolean;
  onInvited: () => void;
}> = ({ workspaceId, personId, name, workspaceName, canGrantAdmin, onInvited }) => {
  const [picking, setPicking] = useState(false);
  const [role, setRole] = useState<InviteRole>("member");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [acceptUrl, setAcceptUrl] = useState<string | null>(null);

  const send = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const invited = await inviteContact(workspaceId, personId, role);
      useToastStore.getState().push({ kind: "success", title: `Invited ${name} to ${workspaceName}` });
      if (invited.acceptUrl) setAcceptUrl(invited.acceptUrl);
      else onInvited(); // a bridge with no link key yet: the toast is the whole success
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not send the invite.");
    } finally {
      setBusy(false);
    }
  };

  if (acceptUrl) return <AcceptLinkModal link={acceptUrl} onClose={onInvited} />;
  return (
    <div className="mt-3 space-y-2" data-contact-invite={personId}>
      {picking ? (<>
        <label className="block space-y-1 text-sm">
          <span>Role in {workspaceName}</span>
          <InviteRoleSelect value={role} onChange={setRole} allowAdmin={canGrantAdmin} disabled={busy} />
        </label>
        <div className="flex gap-2">
          <Button tone="primary" disabled={busy} onClick={() => void send()}>{busy ? "…" : "Send invite"}</Button>
          <Button disabled={busy} onClick={() => setPicking(false)}>Cancel</Button>
        </div>
      </>) : (
        <Button onClick={() => setPicking(true)}>Invite to workspace</Button>
      )}
      {notice && <InviteError message={notice} />}
    </div>
  );
};
