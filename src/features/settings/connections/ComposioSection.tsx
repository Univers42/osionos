// The owner's own Composio key in ASAP Local (integrations plan D3): Composio offers apps the
// built-in pieces do not, signs the owner in to them on its own pages and keeps those logins on its
// cloud. The desktop keeps the key and runs one tool at a time; this page never sees the key again.
import React, { useEffect, useId, useState } from "react";
import { ApiError } from "@/shared/api/client";
import { Button, Input, Select } from "@/shared/ui";
import { composioStatus, connectComposio, disconnectComposio, searchComposio, signInComposioApp, type ComposioApp, type ComposioStatus, type PieceAction } from "@/features/integrations/api/localIntegrations";
import { COMPOSIO_DISCONNECT_NOTE, COMPOSIO_NOTE, integrationError } from "@/features/integrations/model/actionForm";
import { FIELD_LABEL, MCP_BOX, MCP_TEXT_DANGER_SM, MCP_TEXT_MUTED_SM, MCP_TEXT_MUTED_XS, MCP_TITLE, MCP_TOOL_LIST } from "../ai/aiPanelClasses";
import { ActionForm } from "./LocalActionRunner";

const COMPOSIO = { composio: true } as const;

const KeyForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const id = useId();
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async () => {
    const key = secret.trim();
    setSecret("");
    if (!key) return;
    setBusy(true); setError("");
    try { await connectComposio(key); onDone(); }
    catch (e) { setError(integrationError(e)); }
    finally { setBusy(false); }
  };
  return (
    <form className="mt-2 space-y-2" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <label htmlFor={`${id}-key`} className={FIELD_LABEL}>Composio API key</label>
      <Input id={`${id}-key`} type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} data-testid="composio-key" />
      <Button tone="primary" type="submit" disabled={busy || !secret.trim()}>{busy ? "Checking…" : "Connect"}</Button>
      {error ? <p role="alert" className={MCP_TEXT_DANGER_SM}>{error}</p> : null}
    </form>
  );
};

const AppRow: React.FC<{ app: ComposioApp }> = ({ app }) => {
  const [note, setNote] = useState("");
  const signIn = async () => {
    try { await signInComposioApp(app.toolkit); setNote("Finish signing in in your browser, then search again."); }
    catch (e) { setNote(integrationError(e)); }
  };
  return (
    <div className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className={MCP_TITLE}>{app.toolkit}</div>
        <p className={`line-clamp-1 ${MCP_TEXT_MUTED_XS}`}>{note || app.description}</p>
      </div>
      {app.connected ? <span className={MCP_TEXT_MUTED_XS}>Signed in</span> : <Button onClick={() => void signIn()}>Sign in</Button>}
    </div>
  );
};

const ToolSearch: React.FC = () => {
  const id = useId();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ apps: ComposioApp[]; actions: PieceAction[] } | null>(null);
  const [actionName, setActionName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const search = async () => {
    if (query.trim().length < 2) return;
    setBusy(true); setError("");
    try { const result = await searchComposio(query.trim()); setFound(result); setActionName(result.actions[0]?.name ?? ""); }
    catch (e) { setError(integrationError(e)); }
    finally { setBusy(false); }
  };
  const action = found?.actions.find((a) => a.name === actionName);
  return (
    <div className="space-y-3">
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void search(); }}>
        <div className="min-w-0 flex-1"><label htmlFor={`${id}-q`} className={FIELD_LABEL}>What should an app do?</label>
          <Input id={`${id}-q`} value={query} placeholder="list my GitHub repositories" onChange={(e) => setQuery(e.target.value)} data-testid="composio-search" /></div>
        <Button type="submit" disabled={busy || query.trim().length < 2}>{busy ? "Searching…" : "Search"}</Button>
      </form>
      {error ? <p role="alert" className={MCP_TEXT_DANGER_SM}>{error}</p> : null}
      {found && found.apps.length > 0 ? <div className={`${MCP_TOOL_LIST} px-3`} data-testid="composio-apps">{found.apps.map((a) => <AppRow key={a.toolkit} app={a} />)}</div> : null}
      {found && found.actions.length === 0 ? <p className={MCP_TEXT_MUTED_SM}>No tool matches. Try other words.</p> : null}
      {found && action ? (
        <div className="space-y-3" data-testid="composio-runner">
          <div><label htmlFor={`${id}-act`} className={FIELD_LABEL}>Tool</label>
            <Select id={`${id}-act`} value={action.name} onChange={(e) => setActionName(e.target.value)}>
              {found.actions.map((a) => <option key={a.name} value={a.name}>{a.displayName}</option>)}
            </Select></div>
          <ActionForm key={action.name} target={COMPOSIO} action={action} />
        </div>
      ) : null}
    </div>
  );
};

export const ComposioSection: React.FC = () => {
  // "absent": a desktop without Composio (an older build) answers 404, and the card stays away.
  const [status, setStatus] = useState<ComposioStatus | "absent" | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try { const s = await composioStatus(); if (active) { setStatus(s); setError(""); } }
      catch (e) { if (active) { if (e instanceof ApiError && e.status === 404) setStatus("absent"); else setError(integrationError(e)); } }
    };
    void load();
    return () => { active = false; };
  }, [version]);

  const forget = async () => {
    try { await disconnectComposio(); reload(); } catch (e) { setError(integrationError(e)); }
  };

  if (status === "absent") return null;
  return (
    <div className={`space-y-3 ${MCP_BOX}`} data-testid="composio">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className={MCP_TITLE}>Composio</div>
          <p className={`mt-0.5 ${MCP_TEXT_MUTED_XS}`}>Hundreds more apps through your own Composio account. {COMPOSIO_NOTE}</p>
        </div>
        {status?.connected ? <Button tone="danger" onClick={() => void forget()}>Disconnect</Button> : null}
      </div>
      {status?.sealed === false ? <p className={MCP_TEXT_DANGER_SM}>This system has no keychain, so the key is stored in a file only this user account can read.</p> : null}
      {status === null ? null : status.connected ? <><ToolSearch /><p className={MCP_TEXT_MUTED_XS}>{COMPOSIO_DISCONNECT_NOTE}</p></> : <KeyForm onDone={reload} />}
      {error ? <p role="alert" className={MCP_TEXT_DANGER_SM}>{error}</p> : null}
    </div>
  );
};
