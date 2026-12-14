// Runs one action of a connected app from Settings, so a connection can be
// tried right after it is made. The desktop runs the piece; this page sends typed props only.
import React, { useEffect, useId, useMemo, useState } from "react";
import { Button, Checkbox, Input, Select, Textarea } from "@/shared/ui";
import { dropdownChoices, runAction, type AppConnection, type DropdownChoices, type Piece, type PieceAction, type PieceProp, type Target } from "@/features/integrations/api/localIntegrations";
import { fillableProps, initialValues, integrationError, typedProps, type FormValues } from "@/features/integrations/model/actionForm";
import { FIELD_LABEL, MCP_BOX, MCP_TEXT_DANGER_SM, MCP_TEXT_MUTED_SM, MCP_TITLE } from "../ai/aiPanelClasses";

type Source = { key: string; label: string; piece: Piece; target: { connectionId: string } };

/** Each connection whose piece the desktop still lists, as something to run. */
export function runSources(pieces: Piece[], connections: AppConnection[]): Source[] {
  const byName = new Map(pieces.map((p) => [p.name, p]));
  return connections.flatMap((c) => { const piece = byName.get(c.piece); return piece ? [{ key: c.id, label: c.label, piece, target: { connectionId: c.id } }] : []; });
}

const Field: React.FC<{ id: string; prop: PieceProp; value: string | boolean; choices?: DropdownChoices; onChange: (v: string | boolean) => void }> = ({ id, prop, value, choices, onChange }) => {
  const label = <label htmlFor={id} className={FIELD_LABEL}>{prop.displayName}{prop.required ? " *" : ""}</label>;
  if (prop.type === "CHECKBOX") {
    return <Checkbox checked={value === true} onChange={onChange} label={prop.displayName} name={id} />;
  }
  const options = prop.type === "STATIC_DROPDOWN" ? prop.options : prop.type === "DROPDOWN" ? choices?.options : undefined;
  if (options) {
    return (
      <div>{label}
        <Select id={id} value={String(value)} onChange={(e) => onChange(e.target.value)} disabled={choices?.disabled}>
          <option value="">{choices?.placeholder ?? "Choose…"}</option>
          {options.map((o) => <option key={JSON.stringify(o.value)} value={prop.type === "STATIC_DROPDOWN" ? JSON.stringify(o.value) : String(o.value)}>{o.label}</option>)}
        </Select>
      </div>
    );
  }
  const multiline = prop.type === "LONG_TEXT" || prop.type === "JSON" || prop.type === "OBJECT" || prop.type === "ARRAY" || prop.type === "MARKDOWN";
  return (
    <div>{label}
      {multiline
        ? <Textarea id={id} rows={3} value={String(value)} onChange={(e) => onChange(e.target.value)} />
        : <Input id={id} type="text" value={String(value)} onChange={(e) => onChange(e.target.value)} />}
      {prop.description ? <p className={MCP_TEXT_MUTED_SM}>{prop.description}</p> : null}
    </div>
  );
};

// One action's form; keyed by connection and action, so its state starts fresh for each.
export const ActionForm: React.FC<{ target: Target; action: PieceAction }> = ({ target, action }) => {
  const id = useId();
  const [values, setValues] = useState<FormValues>(() => initialValues(action));
  const [choices, setChoices] = useState<Record<string, DropdownChoices>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [output, setOutput] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    for (const p of fillableProps(action).filter((q) => q.type === "DROPDOWN")) {
      dropdownChoices(target, action.name, p.name, {})
        .then((c) => { if (active) setChoices((prev) => ({ ...prev, [p.name]: c })); })
        .catch((e: unknown) => { if (active) setError(integrationError(e)); });
    }
    return () => { active = false; };
  }, [target, action]);

  const run = async () => {
    const typed = typedProps(action, values);
    if ("field" in typed) { setError(`Check "${typed.field}": ${typed.reason === "required" ? "it is required" : typed.reason === "number" ? "it must be a number" : "it must be valid JSON"}.`); return; }
    setBusy(true); setError(""); setOutput(null);
    try { setOutput(JSON.stringify((await runAction(target, action.name, typed.props)).output, null, 2)); }
    catch (e) { setError(integrationError(e)); }
    finally { setBusy(false); }
  };

  return (
    <>
      {action.description ? <p className={MCP_TEXT_MUTED_SM}>{action.description}</p> : null}
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        {fillableProps(action).map((p) => (
          <Field key={p.name} id={`${id}-${p.name}`} prop={p} value={values[p.name] ?? ""} choices={choices[p.name]} onChange={(v) => setValues((prev) => ({ ...prev, [p.name]: v }))} />
        ))}
      </fieldset>
      <Button tone="primary" onClick={() => void run()} disabled={busy}>{busy ? "Running…" : "Run"}</Button>
      {error ? <p role="alert" className={MCP_TEXT_DANGER_SM}>{error}</p> : null}
      {output !== null ? <pre data-testid="local-action-output" className={`${MCP_BOX} max-h-80 overflow-auto whitespace-pre-wrap text-xs`}>{output}</pre> : null}
    </>
  );
};

export const LocalActionRunner: React.FC<{ sources: Source[] }> = ({ sources }) => {
  const id = useId();
  const [sourceKey, setSourceKey] = useState(sources[0]?.key ?? "");
  const source = sources.find((s) => s.key === sourceKey) ?? sources[0];
  const [actionName, setActionName] = useState("");
  const action = useMemo(() => source?.piece.actions.find((a) => a.name === actionName) ?? source?.piece.actions[0], [source, actionName]);
  if (!source || !action) return null;

  return (
    <div className={`space-y-3 ${MCP_BOX}`} data-testid="local-action-runner">
      <div className={MCP_TITLE}>Try an action</div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div><label htmlFor={`${id}-src`} className={FIELD_LABEL}>App</label>
          <Select id={`${id}-src`} value={source.key} onChange={(e) => { setSourceKey(e.target.value); setActionName(""); }}>
            {sources.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </Select></div>
        <div><label htmlFor={`${id}-act`} className={FIELD_LABEL}>Action</label>
          <Select id={`${id}-act`} value={action.name} onChange={(e) => setActionName(e.target.value)}>
            {source.piece.actions.map((a) => <option key={a.name} value={a.name}>{a.displayName}</option>)}
          </Select></div>
      </div>
      <ActionForm key={`${source.key}:${action.name}`} target={source.target} action={action} />
    </div>
  );
};
