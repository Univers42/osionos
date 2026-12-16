import React, { useId, useState } from "react";

import { Modal } from "@osionos/ui/primitives/Modal";
import { Button } from "@osionos/ui/atoms/Button";
import type { PageEntry } from "@/entities/page";

import { customAppDraft } from "../model/customApp";
import { createCustomApp } from "../model/useMarketplaceApps";

const FIELD = "w-full rounded-md border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] px-2 py-1.5 text-sm text-[var(--osio-fg-default)] placeholder:text-[var(--osio-fg-subtle)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--osio-accent)] aria-[invalid=true]:border-[var(--osio-danger)]";
const LABEL = "flex flex-col gap-1 text-xs font-medium text-[var(--osio-fg-subtle)]";

/** Link ships in U1; Embed and Integrate are shown so the sheet's shape does not change later. */
const MODES = [
  { id: "link", label: "Link", hint: "Opens in a new tab", enabled: true },
  { id: "embed", label: "Embed", hint: "Coming", enabled: false },
  { id: "integrate", label: "Integrate", hint: "Coming", enabled: false },
] as const;

interface Props {
  onClose: () => void;
  onAdded: (app: PageEntry) => void;
  /** The pre-U1 flow: an empty draft opened in the editor. */
  onBuildDraft: () => void;
  /** What a dropped link or shortcut named: the fields start filled and already checked. */
  initial?: { name: string; address: string };
}

/** "Add app": name + address, Link mode only (groot ADR 0087 U1). Private to its creator (RL22). */
export const AddAppSheet: React.FC<Props> = ({ onClose, onAdded, onBuildDraft, initial }) => {
  const [name, setName] = useState(initial?.name ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [touched, setTouched] = useState(Boolean(initial));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const ids = { address: useId(), hint: useId() };
  const draft = customAppDraft(name, address);
  const addressError = touched && !draft.ok && draft.field === "address" ? draft.message : null;
  const nameError = touched && !draft.ok && draft.field === "name" ? draft.message : null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!draft.ok) return;
    setBusy(true);
    const result = await createCustomApp(draft.body);
    setBusy(false);
    if (result.ok) onAdded(result.app);
    else setFailed(result.message);
  };

  return (
    <Modal open onClose={onClose} size="md" title="Add app">
      <form className="flex flex-col gap-3 p-4" onSubmit={submit} noValidate>
        <label className={LABEL}>
          Name
          <input name="custom-app-name" className={FIELD} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={nameError ? true : undefined} placeholder="Home router" autoFocus />
          {nameError ? <span className="text-xs text-[var(--osio-danger)]">{nameError}</span> : null}
        </label>
        <label className={LABEL} htmlFor={ids.address}>Address</label>
        <input
          id={ids.address}
          name="custom-app-address"
          className={`${FIELD} -mt-2`}
          value={address}
          onChange={(e) => { setAddress(e.target.value); setFailed(null); }}
          onBlur={() => address && setTouched(true)}
          aria-invalid={addressError ? true : undefined}
          aria-describedby={ids.hint}
          placeholder="https://app.example.com, 192.168.1.20:8123"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
        />
        <p id={ids.hint} aria-live="polite" className={`-mt-2 text-xs ${addressError ? "text-[var(--osio-danger)]" : "text-[var(--osio-fg-subtle)]"}`}>
          {addressError ?? (draft.ok ? `Opens ${draft.displayHost}${draft.isPrivate ? " — a private address, reachable only from your own network" : ""}` : "A URL, host:port or IP address.")}
        </p>
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-xs font-medium text-[var(--osio-fg-subtle)]">Mode</legend>
          <div className="grid grid-cols-3 gap-2">
            {MODES.map((mode) => (
              <label key={mode.id} className={`flex flex-col rounded-md border border-[var(--osio-border-default)] px-2 py-1.5 text-sm ${mode.enabled ? "text-[var(--osio-fg-default)] has-[:checked]:border-[var(--osio-accent)]" : "cursor-not-allowed text-[var(--osio-fg-subtle)]"}`}>
                <span className="flex items-center gap-1.5">
                  <input type="radio" name="custom-app-mode" value={mode.id} defaultChecked={mode.id === "link"} disabled={!mode.enabled} />
                  {mode.label}
                </span>
                <span className="text-xs text-[var(--osio-fg-subtle)]">{mode.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="text-xs text-[var(--osio-fg-subtle)]">Only you see this app. Custom apps cannot be published.</p>
        {failed ? <p role="alert" className="text-xs text-[var(--osio-danger)]">{failed}</p> : null}
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <Button type="button" tone="ghost" onClick={onBuildDraft} disabled={busy}>Build a draft app instead</Button>
          <div className="flex gap-2">
            <Button type="button" tone="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button type="submit" tone="primary" disabled={busy}>Add app</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
