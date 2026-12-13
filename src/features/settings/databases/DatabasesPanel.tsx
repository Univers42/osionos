/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   DatabasesPanel.tsx                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Settings → Databases (H6, ADR 0089 RM22/RM23): attach an external database the
// workspace reads through the external plane, test it, open it in the database
// browser, detach it. Reached only while the bridge serves `h6Attach`.
//
// The connection string is a password field: never autofilled, never shown back,
// cleared the moment the attach call returns, whatever it answered.

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Database } from "lucide-react";

import { Button, Input, Select } from "@/shared/ui";
import { invalidateLiveMounts } from "@/widgets/database-view/model/liveMountCatalog";
import { openAndFocusPanel } from "@/widgets/activity-rail/model/panelFocus";
import { ConfirmModal } from "@/features/settings/ui/ConfirmModals";
import { DataTable, EmptyState, PanelStatus, Section, SettingRow, type PanelStatusState } from "@/features/settings/ui/settingsKit";
import {
  DSN_MAX, H6_ENGINES, LOCAL_ENGINES, NAME_MAX, REFUSED_DESTINATIONS, attachWaitMessage, engineLabel, probeLabel, validateAttachInput, type AttachedDatabase,
} from "./databaseAttach";
import { AttachFolderRow } from "./AttachFolderRow";
import { attachDatabase, detachDatabase, listAttached, testDatabase } from "./databasesApi";
import { IS_LOCAL_FILES_EDITION } from "@/shared/api/client";
import { isDesktop } from "@/widgets/top-bar/model/desktop";

// ASAP Local attaches through the router bundled in the desktop app, on the owner's own machine:
// loopback and private networks are its point, so the hosted plane's refusals do not apply.
const ENGINES = IS_LOCAL_FILES_EDITION ? LOCAL_ENGINES : H6_ENGINES;
const DSN_HINT = IS_LOCAL_FILES_EDITION
  ? "Kept in your system keychain (or a file only your account can read) and never shown again. A SQLite database is its file's absolute path."
  : "Sealed by the database service on submit and never shown again. Use a read-only user.";
// Caveat: 400 ms can miss a native dialog that opens immediately; a slow network attach on the hosted edition would wrongly need a dialog if this text did not switch to the hosted wording.
const ATTACH_WAIT_DELAY_MS = 400;

const LocalNotice: React.FC = () => (
  <SettingRow
    stack
    title="Your own databases, on this computer or your network"
    description="The app connects through the database router it bundles; nothing goes through a server. You confirm each new connection in a system dialog."
  />
);

const ReadOnlyNotice: React.FC = () => (
  <SettingRow
    stack
    title="Read-only, from outside your network"
    description={
      <>
        <span>The workspace can list and read rows; it can never write, change the schema, or run raw SQL. Connections leave from a separate plane that refuses these destinations:</span>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {REFUSED_DESTINATIONS.map((destination) => <li key={destination}>{destination}</li>)}
        </ul>
      </>
    }
  />
);

interface AttachFormProps {
  workspaceId: string;
  disabled?: boolean;
  onAttached: () => void;
}

const AttachForm: React.FC<AttachFormProps> = ({ workspaceId, disabled = false, onAttached }) => {
  const ids = { engine: useId(), name: useId(), dsn: useId(), dsnHint: useId() };
  const [engine, setEngine] = useState(ENGINES[0].id);
  const [name, setName] = useState("");
  const [dsn, setDsn] = useState("");
  const [busy, setBusy] = useState(false);
  const [showAttachWait, setShowAttachWait] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const attachWaitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearAttachWaitTimer = useCallback(() => {
    if (attachWaitTimer.current !== null) {
      clearTimeout(attachWaitTimer.current);
      attachWaitTimer.current = null;
    }
  }, []);
  useEffect(() => () => clearAttachWaitTimer(), [clearAttachWaitTimer]);
  const placeholder = ENGINES.find((candidate) => candidate.id === engine)?.placeholder;
  const isDesktopHost = isDesktop();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);
    const problem = validateAttachInput({ engine, name, dsn }, ENGINES);
    setError(problem);
    if (problem) return;
    setBusy(true);
    setShowAttachWait(false);
    clearAttachWaitTimer();
    attachWaitTimer.current = setTimeout(() => setShowAttachWait(true), ATTACH_WAIT_DELAY_MS);
    try {
      const outcome = await attachDatabase(workspaceId, { engine, name, dsn });
      if (outcome.kind === "ok") {
        setName("");
        setNotice(`${name.trim()} is attached.`);
        onAttached();
      } else {
        setError(outcome.kind === "disabled" ? "Attaching databases is not available." : outcome.message);
      }
    } finally {
      clearAttachWaitTimer();
      setShowAttachWait(false);
      setDsn("");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="w-full">
      <SettingRow
        title={<label htmlFor={ids.engine}>Engine</label>}
        description="Only these engines can be attached."
        action={
          <Select id={ids.engine} name="engine" value={engine} disabled={busy || disabled} onChange={(event) => setEngine(event.target.value)}>
            {ENGINES.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.label}</option>)}
          </Select>
        }
      />
      <SettingRow
        title={<label htmlFor={ids.name}>Name</label>}
        description={`How the database appears in the browser, up to ${NAME_MAX} characters.`}
        action={<Input id={ids.name} name="database-name" value={name} maxLength={NAME_MAX} placeholder="sales-replica" autoComplete="off" disabled={busy || disabled} onChange={(event) => setName(event.target.value)} />}
      />
      <SettingRow
        stack
        title={<label htmlFor={ids.dsn}>Connection string</label>}
        description={<span id={ids.dsnHint}>{DSN_HINT}</span>}
        action={
          <Input
            id={ids.dsn}
            name="connection-string"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={dsn}
            maxLength={DSN_MAX}
            placeholder={placeholder}
            aria-describedby={ids.dsnHint}
            disabled={busy || disabled}
            className="w-[min(560px,80vw)] font-mono"
            onChange={(event) => setDsn(event.target.value)}
          />
        }
      />
      <SettingRow
        danger={Boolean(error)}
        title={error ? <span role="alert">{error}</span> : <span role="status">{notice ?? "Ready to attach."}</span>}
        action={<Button type="submit" tone="primary" disabled={busy || disabled}>{busy ? "Attaching…" : "Attach database"}</Button>}
      />
      {busy && showAttachWait && (
        <p role="status" aria-live="polite" className="mt-2 text-sm text-osio-fg-muted">
          {attachWaitMessage(isDesktopHost)}
        </p>
      )}
    </form>
  );
};

interface AttachedListProps {
  databases: AttachedDatabase[];
  onChanged: () => void;
}

const AttachedList: React.FC<AttachedListProps> = ({ databases, onChanged }) => {
  const [results, setResults] = useState<Record<string, string>>({});
  const [testing, setTesting] = useState<string | null>(null);
  const [pendingDetach, setPendingDetach] = useState<AttachedDatabase | null>(null);

  async function test(database: AttachedDatabase) {
    setTesting(database.id);
    const outcome = await testDatabase(database.id);
    const label = outcome.kind === "ok" ? probeLabel(outcome.value) : outcome.kind === "disabled" ? "Not available." : outcome.message;
    setResults((previous) => ({ ...previous, [database.id]: label }));
    setTesting(null);
  }

  function open() {
    invalidateLiveMounts();
    openAndFocusPanel("database");
  }

  const rows = databases.map((database) => [
    <div key="database" className="min-w-0">
      <span className="block truncate font-medium">{database.name}</span>
      <span className="block text-xs">
        {engineLabel(database.engine)}
        <span role="status">{testing === database.id ? " · Testing…" : results[database.id] ? ` · ${results[database.id]}` : ""}</span>
      </span>
    </div>,
    <div key="actions" className="flex justify-end gap-2">
      <Button size="sm" tone="ghost" disabled={testing === database.id} aria-label={`Test ${database.name}`} onClick={() => void test(database)}>Test</Button>
      <Button size="sm" tone="ghost" aria-label={`Open ${database.name}`} onClick={open}>Open</Button>
      <Button size="sm" tone="danger-subtle" aria-label={`Detach ${database.name}`} onClick={() => setPendingDetach(database)}>Detach</Button>
    </div>,
  ]);

  return (
    <>
      <DataTable
        headers={["Database", ""]}
        rows={rows}
        empty={<EmptyState icon={<Database size={16} />} title="No database attached" hint="Attach one above; it appears here and in the database browser." />}
      />
      {pendingDetach && (
        <ConfirmModal
          title="Detach database"
          message={`Detach ${pendingDetach.name}? The workspace stops reading it; the database itself is not touched.`}
          actionLabel="Detach"
          danger
          onConfirm={async () => {
            await detachDatabase(pendingDetach.id);
            invalidateLiveMounts();
            onChanged();
          }}
          onClose={() => setPendingDetach(null)}
        />
      )}
    </>
  );
};

export const DatabasesPanel: React.FC<{ workspaceId?: string }> = ({ workspaceId }) => {
  const [status, setStatus] = useState<PanelStatusState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);
  const [databases, setDatabases] = useState<AttachedDatabase[]>([]);

  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  const onAttached = () => { invalidateLiveMounts(); reload(); };

  useEffect(() => {
    if (!workspaceId) return undefined;
    let live = true;
    void listAttached(workspaceId).then((outcome) => {
      if (!live) return;
      if (outcome.kind === "ok") {
        setLockedMessage(null);
        setDatabases(outcome.value);
        setStatus("ready");
        return;
      }
      if (outcome.kind === "locked") {
        setLockedMessage(outcome.message);
        setError(null);
        setStatus("ready");
        return;
      }
      setLockedMessage(null);
      setError(outcome.kind === "disabled" ? "Attaching databases is not available on this server." : outcome.message);
      setStatus("error");
    });
    return () => { live = false; };
  }, [workspaceId, revision]);

  if (!workspaceId) return <EmptyState icon={<Database size={16} />} title="Open a workspace first" hint="Databases attach to a workspace." />;

  const locked = Boolean(lockedMessage);

  return (
    <div className="flex flex-col gap-8">
      <Section title="Attach database" anchor="attach-database" description="Connect a database you already run so the workspace can read it.">
        {lockedMessage && <p role="status" className="text-sm text-osio-fg-muted">{lockedMessage}</p>}
        {IS_LOCAL_FILES_EDITION ? <LocalNotice /> : <ReadOnlyNotice />}
        {IS_LOCAL_FILES_EDITION && <AttachFolderRow onAttached={onAttached} disabled={locked} />}
        <AttachForm workspaceId={workspaceId} disabled={locked} onAttached={onAttached} />
      </Section>
      {!locked && (
        <Section title="Attached databases">
          <PanelStatus status={status} error={error} onRetry={() => { setStatus("loading"); reload(); }}>
            <AttachedList databases={databases} onChanged={reload} />
          </PanelStatus>
        </Section>
      )}
    </div>
  );
};
