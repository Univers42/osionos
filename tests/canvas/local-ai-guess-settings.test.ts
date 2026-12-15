/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   local-ai-guess-settings.test.ts                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS33, LS38: Settings › AI shows the guess toggle off by default, names the provider's
// host and what each pause sends, shows today's count against the cap, and turns main's guess
// refusals into sentences.

import "./support/stub-bridge.ts";

import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const { ApiError } = await import("../../src/shared/api/client.ts");
const { localProviderError, parseGuessModels } = await import("../../src/features/settings/ai/localProviderModel.ts");
const { LocalAiGuessFields } = await import("../../src/features/settings/ai/LocalAiGuessSection.tsx");

const SETTINGS = { on: false, models: [], using: ["nvidia/nemotron-3.5-lightning:free", "liquid/lfm-3-1.7b:free"], host: "openrouter.ai", today: 3, perDay: 40 };
const noop = () => undefined;

function render(overrides: Partial<typeof SETTINGS> = {}, busy = false): string {
  return renderToStaticMarkup(React.createElement(LocalAiGuessFields, {
    settings: { ...SETTINGS, ...overrides }, modelsText: "", busy, error: "", onToggle: noop, onModelsText: noop, onSave: noop,
  }));
}

test("LS33: the toggle is off until the owner turns it on, and says where each pause goes", () => {
  const html = render();
  assert.match(html, /role="switch"[^>]*aria-checked="false"/);
  assert.match(html, /openrouter\.ai/);
  assert.match(html, /each pause sends what you typed/);
  assert.match(render({ on: true }), /role="switch"[^>]*aria-checked="true"/);
});

test("LS38: today's guesses are shown against the daily cap", () => {
  assert.match(render(), /Today: 3 of 40/);
});

test("LS44: with no provider the toggle can't be turned on and says why", () => {
  const html = render({ host: null, using: [] });
  assert.match(html, /role="switch"[^>]*disabled=""/);
  assert.match(html, /Set an AI provider above first/);
});

test("LS34: the models box shows main's defaults as its placeholder, one per line", () => {
  assert.match(render(), /placeholder="nvidia\/nemotron-3\.5-lightning:free\nliquid\/lfm-3-1\.7b:free"/);
});

test("LS34: typed models are split on lines and commas, trimmed, empty lines dropped", () => {
  assert.deepEqual(parseGuessModels(" a/b:free \n\n c/d , e/f\n"), ["a/b:free", "c/d", "e/f"]);
  assert.deepEqual(parseGuessModels("  \n "), []);
});

test("main's guess refusals read as sentences", () => {
  assert.match(localProviderError(new ApiError("invalid_guess_settings", 400, "invalid_guess_settings")), /up to 5/i);
  assert.match(localProviderError(new ApiError("no_provider", 409, "no_provider")), /provider/i);
});
