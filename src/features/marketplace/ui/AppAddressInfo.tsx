// An app's addresses as this device last saw them (Apps OS, asap#275): where the name leads, what
// answered and how fast. Drawn at once from what is already known; a check's answer arrives later.

import React, { useEffect } from "react";

import { Button } from "@osionos/ui/atoms/Button";

import { APP_HEALTH_LABEL, checkAppHealth, useAppAddressStates, useAppHealthDetails, type AppHealthState } from "../model/appHealth";
import { healthDetailLines, type AppHealthDetail } from "../model/appHealthDetail";
import { AppHealthDot } from "./AppHealthDot";

const FORMAT = {
  time: (at: number) => new Date(at).toLocaleTimeString(),
  date: (at: number) => new Date(at).toLocaleDateString(),
};

interface ListProps {
  details: Readonly<Record<string, AppHealthDetail>> | undefined;
  states: Readonly<Record<string, AppHealthState>> | undefined;
  onCheck: () => void;
}

export const AppAddressList: React.FC<ListProps> = ({ details, states, onCheck }) => {
  const seen = Object.entries(details ?? {});
  return (
    <section aria-label="Addresses" className="flex flex-col gap-2 rounded-md border border-[var(--osio-border-default)] p-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xs font-semibold text-[var(--osio-fg-default)]">Addresses</h3>
        <Button tone="ghost" onClick={onCheck}>Check again</Button>
      </div>
      {seen.length === 0 ? <p role="status" className="text-xs text-[var(--osio-fg-subtle)]">{states ? "Checking from this device." : "Not checked from this device yet."}</p> : null}
      {seen.map(([id, detail]) => {
        const state = states?.[id];
        return (
          <div key={id} className="flex flex-col gap-1">
            {state ? <p role="status" className="flex items-center gap-1.5 text-xs text-[var(--osio-fg-default)]"><AppHealthDot state={state} />{APP_HEALTH_LABEL[state]}</p> : null}
            <dl className="grid grid-cols-[max-content_1fr] gap-x-3 gap-y-0.5 text-xs">
              {healthDetailLines(detail, FORMAT).map((line) => (
                <React.Fragment key={line.label}>
                  <dt className="text-[var(--osio-fg-subtle)]">{line.label}</dt>
                  <dd className="min-w-0 break-words text-[var(--osio-fg-default)]">{line.value}</dd>
                </React.Fragment>
              ))}
            </dl>
          </div>
        );
      })}
      <p className="text-3xs text-[var(--osio-fg-subtle)]">Checked from this device. None of this leaves it.</p>
    </section>
  );
};

/** Opening it is the owner asking: the desktop may check the app's addresses from now on (AO19). */
export const AppAddressInfo: React.FC<{ appId: string }> = ({ appId }) => {
  const details = useAppHealthDetails(appId);
  const states = useAppAddressStates(appId);
  useEffect(() => checkAppHealth(appId), [appId]);
  return <AppAddressList details={details} states={states} onCheck={() => checkAppHealth(appId)} />;
};
