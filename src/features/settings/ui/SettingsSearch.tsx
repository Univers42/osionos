/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   SettingsSearch.tsx                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/22 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/22 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Settings search, answering from the one registry. Enter opens the first hit —
// navigating plus targeting the anchor in one call; Escape clears the query. The
// query lives in the nav store so the section list filters with it.

import React, { useEffect, useRef } from "react";
import { Search } from "lucide-react";

import { searchSettings, type SettingsSearchHit } from "@/features/settings/model/sections";
import { openSettings, useSettingsNav } from "@/features/settings/model/settingsNav";

// Same cap as the modal handed to screen list rendering. Caveat: deeper matching
// hits beyond the eighth are silently dropped — longer queries win nothing.
const MAX_RESULTS = 8;

// Concentric: the list's 8px radius minus its 4px padding is each row's 4px.
const RESULTS_BOX = "absolute left-0 right-0 top-full z-[var(--osio-z-popover)] mt-2 overflow-hidden rounded-lg border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] p-1 shadow-[var(--osio-shadow-menu)]";

export const SettingsSearch: React.FC = () => {
  const query = useSettingsNav((s) => s.query);
  const setQuery = useSettingsNav((s) => s.setQuery);
  const opens = useSettingsNav((s) => s.opens);
  const inputRef = useRef<HTMLInputElement>(null);
  // Focused on open, never on touch: a phone keyboard would cover what it searches.
  useEffect(() => {
    if (globalThis.matchMedia?.("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
  }, [opens]);
  const results = query.trim() ? searchSettings(query).slice(0, MAX_RESULTS) : [];

  function openResult(hit: SettingsSearchHit) {
    setQuery("");
    openSettings(hit.section.id, hit.anchor.id);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && results[0]) {
      event.preventDefault();
      openResult(results[0]);
    }
    if (event.key === "Escape") setQuery("");
  }

  return (
    <div role="search" data-settings-search className="relative max-w-lg pt-2">
      <label className="flex h-9 items-center gap-2 rounded-md border border-[var(--osio-border-default)] bg-[var(--osio-bg-subtle)] px-3 text-sm text-[var(--osio-fg-muted)] focus-within:border-[var(--osio-accent)]">
        <Search size={16} />
        {/* data-writing-surface: the frame's accent border is the focus mark; the global
            keyboard highlight would box the field a second time inside it. */}
        <input name="search-settings"
          data-writing-surface
          ref={inputRef}
          type="search"
          aria-label="Search settings"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search settings"
          className="min-w-0 flex-1 bg-transparent text-[var(--osio-fg-default)] outline-none placeholder:text-[var(--osio-fg-subtle)]"
        />
      </label>
      {results.length > 0 ? (
        <div className={RESULTS_BOX}>
          {results.map((hit) => (
            <button
              key={`${hit.section.id}-${hit.anchor.id}`}
              type="button"
              className="flex w-full flex-col rounded-sm px-3 py-2 text-left text-sm hover:bg-[var(--osio-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-focus-ring-color)]"
              onClick={() => openResult(hit)}
            >
              <span className="font-medium text-[var(--osio-fg-default)]">{hit.anchor.label}</span>
              <span className="text-xs capitalize text-[var(--osio-fg-muted)]">{hit.section.id.replaceAll("_", " ")}</span>
            </button>
          ))}
        </div>
      ) : query.trim() ? (
        // No hit is an answer too: the search says so instead of dropping the
        // list silently.
        <div className={RESULTS_BOX}>
          <p role="status" className="px-3 py-2 text-sm text-[var(--osio-fg-muted)]">No settings match “{query.trim()}”</p>
        </div>
      ) : null}
    </div>
  );
};
