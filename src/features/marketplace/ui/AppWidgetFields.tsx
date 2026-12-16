/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   AppWidgetFields.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";

import { APP_WIDGET_LIMITS, type WidgetDraft } from "../model/appWidget";

interface Props {
  draft: WidgetDraft;
  onChange: (draft: WidgetDraft) => void;
  fieldClass: string;
  labelClass: string;
}

/** The part of an app's editor that gives it a widget on the Apps desktop: a switch, the path
 *  the widget is served at, and its size in tiles. */
export const AppWidgetFields: React.FC<Props> = ({ draft, onChange, fieldClass, labelClass }) => {
  const size = (key: "w" | "h", label: string) => (
    <label className={labelClass}>
      {label}
      <input name={`widget-${key}`} type="number" min={1} max={APP_WIDGET_LIMITS.span} step={1} className={fieldClass} value={draft[key]} onChange={(event) => onChange({ ...draft, [key]: event.target.valueAsNumber })} />
    </label>
  );
  return (
    <fieldset className="flex flex-col gap-2 rounded-md border border-[var(--osio-border-default)] p-3">
      <legend className="px-1 text-xs font-semibold text-[var(--osio-fg-default)]">Widget</legend>
      <label className="flex items-center gap-2 text-sm text-[var(--osio-fg-default)]">
        <input name="widget-on" type="checkbox" checked={draft.on} onChange={(event) => onChange({ ...draft, on: event.target.checked })} /> Show a widget on the Apps desktop
      </label>
      {draft.on ? (
        <>
          <div className="grid grid-cols-[1fr_5rem_5rem] gap-3">
            <label className={labelClass}>
              Widget path
              <input name="widget-path" className={fieldClass} value={draft.path} onChange={(event) => onChange({ ...draft, path: event.target.value })} placeholder="/" />
            </label>
            {size("w", "Width (tiles)")}
            {size("h", "Height (tiles)")}
          </div>
          <p className="text-3xs text-osio-fg-muted">
            Shown inside the page from the app&apos;s own https address, on another site than this one. The widget keeps its own session: sign in inside the widget.
          </p>
        </>
      ) : null}
    </fieldset>
  );
};
