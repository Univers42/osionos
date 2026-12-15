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

// The launcher's "Web search engine" view (ADR 0111 BD7): pick one of the five fixed engines
// or type a custom template. A refused template is explained in place and changes nothing.
// On the desktop it also holds the per-device web suggestion switch (ADR 0114 LS25), which
// applies at once rather than on Save: turning it off must not wait for a second action.

import React, { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { SEARCH_ENGINES, chosenSearchEngine } from "@/shared/lib/webTab";
import { desktopSuggestBridge } from "@/shared/lib/webTab/suggestBridge";
import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import { saveSearchEngine } from "../model/launcher/launcherPrefsStore";
import { CUSTOM_ENGINE, decideSearchEngine, engineChoiceOf, type EngineChoice } from "../model/launcher/searchEngineSetting";
import { webSuggestPrefs } from "../model/launcher/webSuggestPrefs";
import { FIELD, SUBMIT } from "./launcherForm";

const WebSuggestSwitch: React.FC = () => {
  const prefs = useSyncExternalStore(webSuggestPrefs.subscribe, webSuggestPrefs.get);
  return (
    <label className="flex items-start gap-2 text-sm text-[var(--osio-fg-default)]">
      <input type="checkbox" name="launcher-web-suggest" checked={!prefs.off} onChange={(event) => webSuggestPrefs.setOff(!event.target.checked)} className="mt-1" />
      <span>
        Suggest from the web as I type
        <span className="block text-[var(--osio-fg-muted)]">DuckDuckGo and Google only. The words go to that engine, on this device only.</span>
      </span>
    </label>
  );
};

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
      {desktopSuggestBridge() && <WebSuggestSwitch />}
      <p id="launcher-search-refusal" role="status" className="text-sm text-[var(--osio-fg-muted)]">{refusal}</p>
      <button type="submit" className={SUBMIT}>Save</button>
    </form>
  );
};
