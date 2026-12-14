/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   SearchEngineView.tsx                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's "Web search engine" view (ADR 0109 BD7): pick one of the five fixed engines
// or type a custom template. A refused template is explained in place and changes nothing.

import React, { useLayoutEffect, useRef, useState } from "react";
import { SEARCH_ENGINES, chosenSearchEngine } from "@/shared/lib/webTab";
import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import { saveSearchEngine } from "../model/launcher/launcherPrefsStore";
import { CUSTOM_ENGINE, decideSearchEngine, engineChoiceOf, type EngineChoice } from "../model/launcher/searchEngineSetting";
import { FIELD, SUBMIT } from "./launcherForm";

export const SearchEngineView: React.FC<{ onDone: (moved: boolean) => void }> = ({ onDone }) => {
  const [choice, setChoice] = useState<EngineChoice>(() => engineChoiceOf(chosenSearchEngine()));
  const [refusal, setRefusal] = useState("");
  const selectRef = useRef<HTMLSelectElement>(null);
  useLayoutEffect(() => {
    selectRef.current?.focus();
  }, []);
  const isCustom = choice.engineId === CUSTOM_ENGINE;

  function submit(event: React.FormEvent): void {
    event.preventDefault();
    const decision = decideSearchEngine(choice, chosenSearchEngine());
    if ("refused" in decision) {
      setRefusal(decision.refused);
      return;
    }
    void saveSearchEngine(decision.template).then(({ saved, line }) => useToastStore.getState().push({ kind: saved ? "success" : "warning", title: line }));
    onDone(false);
  }

  return (
    <form className="flex flex-col gap-3 p-5" onSubmit={submit}>
      <label className="flex flex-col gap-1 text-sm text-[var(--osio-fg-default)]">
        Search engine
        <select ref={selectRef} name="launcher-search-engine" value={choice.engineId} onChange={(event) => { setChoice({ ...choice, engineId: event.target.value }); setRefusal(""); }} className={FIELD}>
          {SEARCH_ENGINES.map((engine) => <option key={engine.id} value={engine.id}>{engine.name}</option>)}
          <option value={CUSTOM_ENGINE}>Custom</option>
        </select>
      </label>
      {isCustom && (
        <label className="flex flex-col gap-1 text-sm text-[var(--osio-fg-default)]">
          Search address, with {"{query}"} where the words go
          <input name="launcher-search-template" placeholder="https://search.example.org/?q={query}" value={choice.custom} aria-invalid={refusal !== ""} aria-describedby="launcher-search-refusal" onChange={(event) => { setChoice({ ...choice, custom: event.target.value }); setRefusal(""); }} className={FIELD} />
        </label>
      )}
      <p id="launcher-search-refusal" role="status" className="text-sm text-[var(--osio-fg-muted)]">{refusal}</p>
      <button type="submit" className={SUBMIT}>Save</button>
    </form>
  );
};
