/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LocalAiProviderSection.tsx                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/11 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/11 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useEffect, useId, useState } from "react";
import {
  forgetLocalProvider,
  readLocalProvider,
  saveLocalProvider,
  type LocalProvider,
} from "@/features/ai/api/localProvider";
import { PROVIDER_PRESETS, presetOf } from "./providerPresets";
import { localProviderError, localProviderPanelState } from "./localProviderModel";
import { Button, Input, Select } from "@/shared/ui";
import { ChoiceCard } from "./aiConnectionControls";
import { FIELD_LABEL, MCP_TEXT_DANGER_SM, MCP_TEXT_MUTED_SM } from "./aiPanelClasses";

export const LocalAiProviderSection: React.FC = () => {
  const fieldId = useId();
  const [provider, setProvider] = useState<LocalProvider | null>(null);
  const [preset, setPreset] = useState(() => presetOf(null, null));
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadProvider = async () => {
      try {
        const saved = await readLocalProvider();
        if (!active) return;
        setProvider(saved);
        setPreset(presetOf(saved.wire, saved.baseUrl));
        setBaseUrl(saved.baseUrl ?? "");
        setModel(saved.model ?? "");
      } catch (failure) {
        if (active) setError(localProviderError(failure));
      } finally {
        if (active) setBusy(false);
      }
    };
    void loadProvider();
    return () => { active = false; };
  }, []);

  const choosePreset = (id: string) => {
    const next = PROVIDER_PRESETS.find((option) => option.id === id);
    if (!next) return;
    setPreset(next);
    setBaseUrl(next.baseUrl);
    setModel(next.model);
  };

  const saveProvider = async () => {
    const key = apiKey.trim();
    setApiKey("");
    setBusy(true);
    setError("");
    try {
      const saved = await saveLocalProvider({
        wire: preset.wire,
        baseUrl: baseUrl.trim(),
        model: model.trim(),
        ...(key ? { apiKey: key } : {}),
      });
      setProvider(saved);
      setPreset(presetOf(saved.wire, saved.baseUrl));
      setBaseUrl(saved.baseUrl ?? "");
      setModel(saved.model ?? "");
    } catch (failure) {
      setError(localProviderError(failure));
    } finally {
      setBusy(false);
    }
  };

  const forgetProvider = async () => {
    setBusy(true);
    setError("");
    try {
      await forgetLocalProvider();
      setProvider(null);
      setPreset(presetOf(null, null));
      setBaseUrl("");
      setModel("");
      setApiKey("");
    } catch (failure) {
      setError(localProviderError(failure));
    } finally {
      setBusy(false);
    }
  };

  const keyHint = preset.local
    ? " (optional)"
    : provider?.configured ? " (leave empty to keep the saved one)" : "";
  const panel = localProviderPanelState(provider, busy);

  return (
    <ChoiceCard
      title="AI provider"
      hint="When you save, the desktop app shows a confirmation dialog."
      action={
        <span className="flex items-center gap-2">
          <Button tone="primary" onClick={() => void saveProvider()} disabled={panel.saveDisabled}>
            Save
          </Button>
          {provider?.configured ? (
            <Button tone="danger" onClick={() => void forgetProvider()} disabled={panel.removeDisabled}>
              Forget
            </Button>
          ) : null}
        </span>
      }
    >
      {panel.lockedMessage ? (
        <p role="status" className={MCP_TEXT_DANGER_SM}>{panel.lockedMessage}</p>
      ) : null}
      {provider?.configured ? (
        <p role="status" className={MCP_TEXT_MUTED_SM}>
          Connected: {presetOf(provider.wire, provider.baseUrl).label} · {provider.model}
        </p>
      ) : null}
      <fieldset disabled={panel.saveDisabled} className="min-w-0 space-y-3">
        <div>
          <label htmlFor={`${fieldId}-preset`} className={FIELD_LABEL}>Provider</label>
          <Select
            id={`${fieldId}-preset`}
            value={preset.id}
            onChange={(event) => choosePreset(event.target.value)}
          >
            {PROVIDER_PRESETS.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor={`${fieldId}-url`} className={FIELD_LABEL}>Base URL</label>
          <Input
            id={`${fieldId}-url`} type="text" value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`${fieldId}-model`} className={FIELD_LABEL}>Model</label>
          <Input
            id={`${fieldId}-model`} type="text" value={model}
            onChange={(event) => setModel(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`${fieldId}-key`} className={FIELD_LABEL}>API key{keyHint}</label>
          <Input
            id={`${fieldId}-key`} type="password" autoComplete="off" value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
          />
        </div>
      </fieldset>
      {error && error !== panel.lockedMessage ? <p role="alert" className={MCP_TEXT_DANGER_SM}>{error}</p> : null}
      {provider?.configured && provider.sealed === false ? (
        <p className={MCP_TEXT_DANGER_SM}>
          This system has no keychain, so the key is stored in a file only this user account can read.
        </p>
      ) : null}
      <p className={MCP_TEXT_MUTED_SM}>
        Your prompts, and any workspace text you include, go to this provider. The key stays in the desktop app and is never shown again.
      </p>
    </ChoiceCard>
  );
};
