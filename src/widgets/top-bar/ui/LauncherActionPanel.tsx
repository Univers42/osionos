/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LauncherActionPanel.tsx                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The action panel (L3, LC17): what the active row can do, inside the launcher's
// own dialog. One input serves both the filter and an action's prompt (Rename),
// so focus never falls to the body when the panel switches between them.
// Every key it handles is default-prevented: Modal closes on any Escape that is
// not (F4), and the panel must close first (LC6).

import React, { useLayoutEffect, useRef, useState } from "react";
import { cx } from "@osionos/ui/shared/classNames";
import { filterActions, type LauncherAction, type PromptAction } from "../model/launcher/actions";
import { isModChord, nextActiveIndex } from "../model/launcherNav";
import { Kbd } from "./LauncherRow";

const LIST_ID = "osio-launcher-actions";
const actionOptionId = (action: LauncherAction) => `${LIST_ID}-${action.id}`;

interface LauncherActionPanelProps {
  /** The row the actions act on, named in the list's label. */
  title: string;
  actions: readonly LauncherAction[];
  /** Runs a chosen action the way the list runs a row: then the launcher closes. */
  onRun: (run: () => void) => void;
  onClose: () => void;
}

export const LauncherActionPanel: React.FC<LauncherActionPanelProps> = ({ title, actions, onRun, onClose }) => {
  const [filter, setFilter] = useState("");
  const [prompt, setPrompt] = useState<PromptAction | null>(null);
  const [answer, setAnswer] = useState("");
  const [picked, setPicked] = useState({ filter, index: 0 });
  const shown = filterActions(actions, filter);
  const active = picked.filter === filter ? Math.min(picked.index, shown.length - 1) : shown.length > 0 ? 0 : -1;
  const activeAction = active >= 0 ? shown[active] : undefined;
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus on open; a prompt starts with its text selected, so typing replaces it.
  useLayoutEffect(() => {
    if (prompt) inputRef.current?.select();
    else inputRef.current?.focus();
  }, [prompt]);

  function choose(action: LauncherAction | undefined): void {
    if (!action) return;
    if ("run" in action) { onRun(action.run); return; }
    setPrompt(action);
    setAnswer(action.prompt.initial);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.nativeEvent.isComposing) return;
    if (isModChord(event, "k", false)) { event.preventDefault(); onClose(); return; }
    if (event.key === "Escape") {
      event.preventDefault();
      if (prompt) setPrompt(null);
      else onClose();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (prompt) onRun(() => prompt.prompt.submit(answer));
      else choose(activeAction);
      return;
    }
    if (prompt) return;
    const next = nextActiveIndex({ key: event.key, shift: event.shiftKey }, active, [{ label: "Actions", start: 0, end: shown.length }]);
    if (next === null) return;
    event.preventDefault();
    if (next >= 0) setPicked({ filter, index: next });
  }

  function onBlur(event: React.FocusEvent<HTMLDivElement>): void {
    if (!event.currentTarget.contains(event.relatedTarget)) onClose();
  }

  const listLabel = `Actions for ${title}`;
  return (
    <div
      onBlur={onBlur}
      className="osio-launcher-actions-in absolute bottom-full right-2 z-[2] mb-2 flex w-64 flex-col overflow-hidden rounded-[var(--osio-radius-overlay)] border border-[var(--osio-overlay-border)] bg-[var(--osio-overlay-bg)] shadow-[var(--osio-overlay-shadow)]"
    >
      <ul
        id={LIST_ID}
        role="listbox"
        aria-label={listLabel}
        hidden={prompt !== null}
        onMouseDown={(event) => event.preventDefault()}
        className="max-h-60 overflow-y-auto py-1.5"
      >
        {shown.length === 0 && <li role="presentation" className="px-3 py-2 text-sm text-[var(--osio-fg-subtle)]">No matching actions</li>}
        {shown.map((action, index) => (
          <li
            key={action.id}
            id={actionOptionId(action)}
            role="option"
            aria-selected={index === active}
            onPointerEnter={() => setPicked({ filter, index })}
            onClick={() => choose(action)}
            className={cx(
              "mx-1.5 flex h-8 cursor-pointer items-center gap-2 rounded-[var(--osio-radius-control)] px-2 text-sm text-[var(--osio-fg-default)]",
              index === active ? "bg-[var(--osio-menu-item-hover-bg)]" : "hover:bg-[var(--osio-menu-item-hover-bg)]",
            )}
          >
            <span className="min-w-0 flex-1 truncate">{action.title}</span>
            {index === 0 && <span aria-hidden><Kbd>↵</Kbd></span>}
          </li>
        ))}
      </ul>
      {/* One element in both modes: swapping inputs would drop focus to the body and close the panel. */}
      <input
        ref={inputRef}
        name="launcher-action"
        type="text"
        role={prompt ? undefined : "combobox"}
        aria-expanded={prompt ? undefined : true}
        aria-controls={prompt ? undefined : LIST_ID}
        aria-autocomplete={prompt ? undefined : "list"}
        aria-activedescendant={!prompt && activeAction ? actionOptionId(activeAction) : undefined}
        aria-label={prompt ? prompt.prompt.label : `Search ${listLabel.toLowerCase()}`}
        placeholder={prompt ? undefined : "Search actions"}
        value={prompt ? answer : filter}
        onChange={(event) => (prompt ? setAnswer : setFilter)(event.target.value)}
        onKeyDown={onKeyDown}
        className="h-9 w-full border-t border-[var(--osio-border-default)] bg-transparent px-3 text-sm text-[var(--osio-fg-default)] placeholder:text-[var(--osio-fg-subtle)] focus-visible:outline-none"
      />
    </div>
  );
};

