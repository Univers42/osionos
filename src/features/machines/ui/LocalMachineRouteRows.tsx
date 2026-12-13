// The routes of a machine being added, in the order the desktop tries them: the first row is the
// one tried first, and each row moves by its own buttons so the order is set without dragging. A
// move button at either end is aria-disabled, not disabled, so the focus stays on it as its row
// moves; the model ignores a move past the end.
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import React from "react";

import { Button, Input, Select } from "@/shared/ui";
import { IconButton } from "@osionos/ui/atoms/IconButton";

import { MAX_ROUTES, ROUTE_KINDS, routeNames, type RouteAction, type RouteKind, type RouteRow } from "../model/addLocalMachineForm";

type Props = {
  rows: RouteRow[];
  problems?: Record<number, string>;
  onChange(rows: RouteRow[]): void;
  onAction(action: RouteAction): void;
};

const errorClass = "text-sm text-[var(--osio-danger)]";
const endClass = "aria-disabled:cursor-not-allowed aria-disabled:opacity-60";

export const LocalMachineRouteRows: React.FC<Props> = ({ rows, problems, onChange, onAction }) => {
  const names = routeNames(rows);
  const edit = (index: number, part: Partial<Omit<RouteRow, "key">>) =>
    onChange(rows.map((row, at) => (at === index ? { ...row, ...part } : row)));
  return (
    <fieldset className="space-y-2">
      <legend className="block text-sm font-medium text-[var(--osio-fg-default)]">Routes, in the order ASAP tries them</legend>
      <ol className="space-y-2">
        {rows.map((row, index) => {
          const named = `route ${index + 1} (${names[index]})`;
          const problemId = `route-problem-${row.key}`;
          const problem = problems?.[row.key];
          return (
            <li key={row.key} className="space-y-1">
              <span className="text-xs text-[var(--osio-fg-muted)]">{index === 0 ? "Tried first" : `Then, if that fails (${index + 1})`}</span>
              <div className="flex flex-wrap items-center gap-1">
                <Select id={`route-kind-${row.key}`} aria-label={`Kind of ${named}`} value={row.kind} onChange={(event) => edit(index, { kind: event.target.value as RouteKind })} className="w-28 shrink-0">
                  {ROUTE_KINDS.map((kind) => <option key={kind} value={kind}>{kind}</option>)}
                </Select>
                <Input
                  id={`route-host-${row.key}`}
                  aria-label={`Address of ${named}`}
                  aria-invalid={problem ? true : undefined}
                  aria-describedby={problem ? problemId : undefined}
                  value={row.host}
                  onChange={(event) => edit(index, { host: event.target.value })}
                  placeholder="studio.local or 192.168.1.20"
                  autoComplete="off"
                  spellCheck={false}
                  className="min-w-[10rem] flex-1"
                />
                <IconButton label={`Move ${named} up`} className={endClass} aria-disabled={index === 0 || undefined} onClick={() => onAction({ kind: "move", index, by: -1 })}>
                  <ArrowUp size={14} aria-hidden="true" />
                </IconButton>
                <IconButton label={`Move ${named} down`} className={endClass} aria-disabled={index === rows.length - 1 || undefined} onClick={() => onAction({ kind: "move", index, by: 1 })}>
                  <ArrowDown size={14} aria-hidden="true" />
                </IconButton>
                <IconButton label={`Remove ${named}`} disabled={rows.length <= 1} onClick={() => onAction({ kind: "remove", index })}>
                  <X size={14} aria-hidden="true" />
                </IconButton>
              </div>
              {problem && <p id={problemId} className={errorClass}>{problem}</p>}
            </li>
          );
        })}
      </ol>
      {rows.length < MAX_ROUTES && (
        <Button size="sm" onClick={() => onAction({ kind: "add" })}>
          <Plus size={14} aria-hidden="true" />
          Add a fallback route
        </Button>
      )}
    </fieldset>
  );
};
