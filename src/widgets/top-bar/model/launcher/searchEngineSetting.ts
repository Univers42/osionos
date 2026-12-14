/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   searchEngineSetting.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The "Web search engine" setting (ADR 0109 BD7): one of the five fixed engines, or a custom
// template that isSearchTemplate accepts. A refused one changes nothing, so searches keep
// the engine they had and the user reads one line saying why.

import { SEARCH_ENGINES, isSearchTemplate, searchEngineHost } from "@/shared/lib/webTab";
import { REFUSED_ENGINE } from "./launcherPrefs";

export const CUSTOM_ENGINE = "custom";

/** The form's state: a fixed engine id or CUSTOM_ENGINE, and the custom template field. */
export interface EngineChoice { engineId: string; custom: string }

export type EngineDecision = { template: string } | { refused: string };

export function engineChoiceOf(template: string): EngineChoice {
  const fixed = SEARCH_ENGINES.find((engine) => engine.template === template);
  return fixed ? { engineId: fixed.id, custom: "" } : { engineId: CUSTOM_ENGINE, custom: template };
}

export function decideSearchEngine(choice: EngineChoice, previous: string): EngineDecision {
  const fixed = SEARCH_ENGINES.find((engine) => engine.id === choice.engineId);
  if (fixed) return { template: fixed.template };
  const custom = choice.custom.trim();
  if (choice.engineId === CUSTOM_ENGINE && isSearchTemplate(custom)) return { template: custom };
  return { refused: `${REFUSED_ENGINE} Searches still use ${searchEngineHost(previous)}.` };
}
