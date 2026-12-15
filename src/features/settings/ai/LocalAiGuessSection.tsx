/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LocalAiGuessSection.tsx                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS33, LS34, LS38: the launcher's AI guess, opt-in per device. Off until the owner turns
// it on here; main keeps the setting, the model list and the counters, so this panel only reads
// and writes them. The fields are split out so the off-by-default contract renders in a test.

import React, { useEffect, useId, useState } from "react";
import { Toggle } from "@osionos/ui/primitives/Toggle";
import { readGuessSettings, saveGuessSettings, type GuessSettings } from "@/features/ai/api/localGuess";
import { Button, Textarea } from "@/shared/ui";
import { ChoiceCard } from "./aiConnectionControls";
import { FIELD_LABEL, MCP_TEXT_DANGER_SM, MCP_TEXT_MUTED_SM } from "./aiPanelClasses";
import { localProviderError, parseGuessModels } from "./localProviderModel";

export interface LocalAiGuessFieldsProps {
  settings: GuessSettings;
  modelsText: string;
  busy: boolean;
  error: string;
  onToggle: (on: boolean) => void;
  onModelsText: (text: string) => void;
  onSave: () => void;
}

export const LocalAiGuessFields: React.FC<LocalAiGuessFieldsProps> = ({ settings, modelsText, busy, error, onToggle, onModelsText, onSave }) => {
  const fieldId = useId();
  const noProvider = settings.host === null;
  return (
    <ChoiceCard
      title="AI guesses in the launcher"
      hint="Gray text after a pause in typing, from your AI provider."
      action={<Toggle checked={settings.on} onChange={onToggle} disabled={busy || noProvider} label="AI guesses in the launcher" describedBy={`${fieldId}-sends`} />}
    >
      <p id={`${fieldId}-sends`} className={MCP_TEXT_MUTED_SM}>
        {noProvider
          ? "Set an AI provider above first."
          : `Sent to ${settings.host}: each pause sends what you typed. Off by default.`}
      </p>
      <p role="status" className={MCP_TEXT_MUTED_SM}>Today: {settings.today} of {settings.perDay}</p>
      <fieldset disabled={busy || noProvider} className="min-w-0 space-y-2">
        <label htmlFor={`${fieldId}-models`} className={FIELD_LABEL}>Models, tried in order (up to 5)</label>
        <Textarea
          id={`${fieldId}-models`} rows={3} value={modelsText} placeholder={settings.using.join("\n")}
          onChange={(event) => onModelsText(event.target.value)}
        />
        <Button tone="primary" onClick={onSave}>Save models</Button>
      </fieldset>
      {error ? <p role="alert" className={MCP_TEXT_DANGER_SM}>{error}</p> : null}
    </ChoiceCard>
  );
};

const NOT_LOADED: GuessSettings = { on: false, models: [], using: [], host: null, today: 0, perDay: 0 };

export const LocalAiGuessSection: React.FC = () => {
  const [settings, setSettings] = useState<GuessSettings>(NOT_LOADED);
  const [modelsText, setModelsText] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  const apply = (next: GuessSettings) => {
    setSettings(next);
    setModelsText(next.models.join("\n"));
  };

  useEffect(() => {
    let active = true;
    readGuessSettings().then(
      (saved) => { if (active) apply(saved); },
      (failure: unknown) => { if (active) setError(localProviderError(failure)); },
    ).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  const save = async (input: { on: boolean; models: string[] }) => {
    setBusy(true);
    setError("");
    try {
      apply(await saveGuessSettings(input));
    } catch (failure) {
      setError(localProviderError(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <LocalAiGuessFields
      settings={settings} modelsText={modelsText} busy={busy} error={error}
      onToggle={(on) => void save({ on, models: [...settings.models] })}
      onModelsText={setModelsText}
      onSave={() => void save({ on: settings.on, models: parseGuessModels(modelsText) })}
    />
  );
};
