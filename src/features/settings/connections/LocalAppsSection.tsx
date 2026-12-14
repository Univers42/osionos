// ASAP Local's connected apps: AI providers and other apps whose Activepieces pieces run in the
// desktop app. A key is typed once; the desktop checks it with the provider, asks the owner in a
// native dialog and keeps it sealed. This page never sees a saved key again.
import React, { useEffect, useId, useState } from "react";
import { Button, Input } from "@/shared/ui";
import { connectApp, disconnectApp, listConnections, listPieces, type Connections, type Piece } from "@/features/integrations/api/localIntegrations";
import { DISCONNECT_NOTE, integrationError } from "@/features/integrations/model/actionForm";
import { FIELD_LABEL, MCP_BOX, MCP_TEXT_DANGER_SM, MCP_TEXT_MUTED_SM, MCP_TEXT_MUTED_XS, MCP_TITLE, MCP_TOOL_LIST } from "../ai/aiPanelClasses";
import { ComposioSection } from "./ComposioSection";
import { LocalActionRunner, runSources } from "./LocalActionRunner";

const KeyForm: React.FC<{ piece: Piece; onDone: () => void; onCancel: () => void }> = ({ piece, onDone, onCancel }) => {
  const id = useId();
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async () => {
    const key = secret.trim();
    setSecret("");
    if (!key) return;
    setBusy(true); setError("");
    try { await connectApp(piece.name, key); onDone(); }
    catch (e) { setError(integrationError(e)); }
    finally { setBusy(false); }
  };
  return (
    <form className="mt-2 space-y-2" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <label htmlFor={`${id}-key`} className={FIELD_LABEL}>{piece.auth?.displayName ?? "API key"}</label>
      <Input id={`${id}-key`} type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} data-testid={`local-app-key-${piece.name}`} />
      {piece.auth?.description ? <p className={MCP_TEXT_MUTED_SM}>{piece.auth.description}</p> : null}
      <div className="flex gap-2">
        <Button tone="primary" type="submit" disabled={busy || !secret.trim()}>{busy ? "Checking…" : "Connect"}</Button>
        <Button onClick={onCancel} disabled={busy}>Cancel</Button>
      </div>
      {error ? <p role="alert" className={MCP_TEXT_DANGER_SM}>{error}</p> : null}
    </form>
  );
};

export const LocalAppsSection: React.FC = () => {
  const [pieces, setPieces] = useState<Piece[] | null>(null);
  const [state, setState] = useState<Connections | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [p, c] = await Promise.all([listPieces(), listConnections()]);
        if (active) { setPieces(p); setState(c); setError(""); }
      } catch (e) { if (active) setError(integrationError(e)); }
    };
    void load();
    return () => { active = false; };
  }, [version]);

  const forget = async (connectionId: string) => {
    try { await disconnectApp(connectionId); reload(); } catch (e) { setError(integrationError(e)); }
  };

  if (!pieces || !state) return error ? <p role="alert" className={MCP_TEXT_DANGER_SM}>{error}</p> : <p className={MCP_TEXT_MUTED_SM}>Loading apps…</p>;
  const keyed = pieces.filter((p) => p.auth);

  return (
    <section className="space-y-4" data-testid="local-apps">
      <p className={MCP_TEXT_MUTED_SM}>These apps run inside ASAP on this computer. A key you enter is checked with the provider, kept by the desktop app and never shown again; it is sent only to that provider when you run one of its actions.</p>
      {state.sealed === false ? <p className={MCP_TEXT_DANGER_SM}>This system has no keychain, so keys are stored in a file only this user account can read.</p> : null}
      {state.connections.length > 0 ? (
        <div className={`${MCP_TOOL_LIST} px-3`} data-testid="local-app-connections">
          {state.connections.map((c) => (
            <div key={c.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <div className={MCP_TITLE}>{c.label}</div>
                <div className={MCP_TEXT_MUTED_XS}>Connected {new Date(c.createdAt).toLocaleDateString()}</div>
              </div>
              <Button tone="danger" onClick={() => void forget(c.id)}>Disconnect</Button>
            </div>
          ))}
          <p className={`py-2 ${MCP_TEXT_MUTED_XS}`}>{DISCONNECT_NOTE}</p>
        </div>
      ) : null}
      <div className="grid gap-2 sm:grid-cols-2">
        {keyed.map((p) => (
          <div key={p.name} className={MCP_BOX} data-testid={`local-app-${p.name}`}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className={MCP_TITLE}>{p.displayName}</div>
                <p className={`mt-0.5 line-clamp-2 ${MCP_TEXT_MUTED_XS}`}>{p.description}</p>
              </div>
              {open === p.name ? null : <Button tone="primary" onClick={() => setOpen(p.name)}>Connect</Button>}
            </div>
            {open === p.name ? <KeyForm piece={p} onCancel={() => setOpen(null)} onDone={() => { setOpen(null); reload(); }} /> : null}
          </div>
        ))}
      </div>
      {error ? <p role="alert" className={MCP_TEXT_DANGER_SM}>{error}</p> : null}
      <LocalActionRunner key={state.connections.map((c) => c.id).join(",")} sources={runSources(pieces, state.connections)} />
      <ComposioSection />
    </section>
  );
};
