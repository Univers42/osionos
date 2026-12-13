// "Add a machine" in the files edition: another computer reached over SSH, with its routes in the
// order the desktop tries them. The request stays open while the owner answers two native boxes,
// so the form says so and cannot be sent twice. Every refusal is a fixed line from the model, never
// the server's text (MS25), and the typed addresses leave the form's state once the machine is added.
import React, { useId, useRef, useState } from "react";

import { Button, Input, Modal } from "@/shared/ui";

import {
  LABEL_MAX, addMachineBody, applyRouteAction, emptyMachineDraft, formProblems, type AddMachineDraft, type RouteAction,
} from "../model/addLocalMachineForm";
import { addLocalMachine } from "../model/localMachinesApi";
import { refreshLocalMachines } from "../model/useLocalMachines";
import { LocalMachineRouteRows } from "./LocalMachineRouteRows";

const labelClass = "block text-sm font-medium text-[var(--osio-fg-default)]";
const hintClass = "text-sm leading-[18px] text-[var(--osio-fg-muted)]";
const errorClass = "text-sm text-[var(--osio-danger)]";
const DISABLED_LINE = "This version of ASAP cannot add machines.";

type FieldProps = {
  label: string;
  problem?: string;
  hint?: string;
  children: (ids: { id: string; describedBy?: string }) => React.ReactNode;
};

const Field: React.FC<FieldProps> = ({ label, problem, hint, children }) => {
  const id = useId();
  const noteId = `${id}-note`;
  const note = problem ?? hint;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={labelClass}>{label}</label>
      {children({ id, describedBy: note ? noteId : undefined })}
      {note && <p id={noteId} className={problem ? errorClass : hintClass}>{note}</p>}
    </div>
  );
};

function useAddMachineForm(onClose: () => void) {
  const [draft, setDraft] = useState<AddMachineDraft>(emptyMachineDraft);
  const [tried, setTried] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const nextKey = useRef(1);
  const update = (part: Partial<AddMachineDraft>) => setDraft((current) => ({ ...current, ...part }));
  const act = (action: RouteAction) => {
    update({ routes: applyRouteAction(draft.routes, action, nextKey.current) });
    if (action.kind === "add") nextKey.current += 1;
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setTried(true);
    const body = addMachineBody(draft);
    if (!body) return;
    setPending(true);
    setFailure(null);
    const outcome = await addLocalMachine(body);
    setPending(false);
    if (outcome.kind === "ok") {
      setDraft(emptyMachineDraft());
      void refreshLocalMachines();
      onClose();
      return;
    }
    setFailure(outcome.kind === "error" ? outcome.message : DISABLED_LINE);
  }

  return { draft, problems: tried ? formProblems(draft) : {}, pending, failure, update, act, submit };
}

export const AddLocalMachineModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const form = useAddMachineForm(onClose);
  const { draft, problems } = form;
  return (
    <Modal open onClose={onClose} title="Add a machine" description="Another computer you reach over SSH. ASAP tries its routes in the order you set." size="md">
      <form onSubmit={form.submit} className="space-y-4 p-6" noValidate>
        <Field label="Name" problem={problems.label}>
          {({ id, describedBy }) => (
            <Input id={id} value={draft.label} maxLength={LABEL_MAX} required placeholder="Studio" aria-invalid={problems.label ? true : undefined}
              aria-describedby={describedBy} onChange={(event) => form.update({ label: event.target.value })} />
          )}
        </Field>
        <div className="flex flex-wrap gap-4 [&>*]:min-w-[8rem] [&>*]:flex-1">
          <Field label="User (optional)" problem={problems.user} hint="Leave empty to use your ssh config.">
            {({ id, describedBy }) => (
              <Input id={id} value={draft.user} autoComplete="off" spellCheck={false} aria-invalid={problems.user ? true : undefined}
                aria-describedby={describedBy} onChange={(event) => form.update({ user: event.target.value })} />
            )}
          </Field>
          <Field label="Port" problem={problems.port}>
            {({ id, describedBy }) => (
              <Input id={id} value={draft.port} inputMode="numeric" autoComplete="off" aria-invalid={problems.port ? true : undefined}
                aria-describedby={describedBy} onChange={(event) => form.update({ port: event.target.value })} />
            )}
          </Field>
        </div>
        <LocalMachineRouteRows rows={draft.routes} problems={problems.routes} onChange={(routes) => form.update({ routes })} onAction={form.act} />
        {form.pending && <p role="status" className={hintClass}>Confirm in the two boxes ASAP shows.</p>}
        {form.failure && <p role="alert" className={`${errorClass} whitespace-pre-line break-words`}>{form.failure}</p>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" tone="primary" disabled={form.pending}>{form.pending ? "Waiting…" : "Add machine"}</Button>
        </div>
      </form>
    </Modal>
  );
};
