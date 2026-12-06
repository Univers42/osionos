/**
 * The background gallery (H3), shared by ⋯ → Background and Settings → Appearance. Every tile
 * previews through the renderer itself, so a choice applies live. None (and, on a page, Use
 * workspace default) applies at once and offers Undo, like the other settings resets.
 */

import { useMemo, useState } from "react";

import type { Background, BackgroundScope, PaletteToken } from "@/shared/lib/background/background";
import { tokenFill } from "@/shared/lib/background/background";
import { MiniTabs } from "@/features/settings/ui/settingsKit";
import { offerUndo } from "@/shared/lib/undo/undoToast";

import { backgroundLabel, clearChoices, colourChoices, currentLabel, INK_TOKENS, isSameBackground, patternChoices } from "../model/backgroundChoices";
import { BackgroundSwatch } from "./BackgroundSwatch";
import { PhotoTab } from "./PhotoTab";

export interface BackgroundPickerProps {
  readonly scope: BackgroundScope;
  readonly value: Background | null;
  readonly onChange: (background: Background | null) => void;
  /** Who signs an uploaded image: the page id or workspace:<id> (HC19). */
  readonly authority: string;
  /** What a page shows when it has none of its own: the workspace default. */
  readonly inherited?: Background | null;
}

type Tab = "Patterns" | "Colours" | "Photos";
const TABS: Tab[] = ["Patterns", "Colours", "Photos"];

function startTab(value: Background | null): Tab {
  if (value?.kind === "solid" || value?.kind === "gradient") return "Colours";
  if (value?.kind === "media" || value?.kind === "unsplash") return "Photos";
  return "Patterns";
}

function InkRow({ ink, onInk }: { ink: PaletteToken; onInk: (ink: PaletteToken) => void }) {
  return (
    <div role="group" aria-label="Pattern colour" className="flex flex-wrap gap-1.5">
      {INK_TOKENS.map((token) => (
        <button
          key={token}
          type="button"
          aria-label={`${token} pattern colour`}
          aria-pressed={token === ink}
          onClick={() => onInk(token)}
          style={{ background: tokenFill(token) }}
          className={`h-5 w-5 rounded-full border border-[var(--osio-border-strong)] ${token === ink ? "ring-2 ring-[var(--osio-accent)] ring-offset-1" : ""}`}
        />
      ))}
    </div>
  );
}

function ClearRow({ scope, value, onChange }: Pick<BackgroundPickerProps, "scope" | "value" | "onChange">) {
  const clear = (label: string, next: Background | null) => {
    if (isSameBackground(next, value)) return;
    const previous = value;
    onChange(next);
    offerUndo(`Background: ${label}`, () => onChange(previous));
  };
  return (
    <div role="group" aria-label="No background of its own" className="flex flex-wrap gap-1">
      {clearChoices(scope, value).map(({ label, background, pressed }) => (
        <button
          key={label}
          type="button"
          aria-pressed={pressed}
          onClick={() => clear(label, background)}
          className="rounded-[var(--osio-radius-xs)] border border-[var(--osio-border-default)] px-2 py-1 text-xs text-[var(--osio-fg-default)] hover:bg-[var(--osio-bg-hover)] aria-pressed:border-[var(--osio-accent)] aria-pressed:bg-[var(--osio-accent-subtle)] aria-pressed:text-[var(--osio-accent-text)]"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function BackgroundPicker({ scope, value, onChange, authority, inherited = null }: BackgroundPickerProps) {
  const [tab, setTab] = useState<Tab>(() => startTab(value));
  const [ink, setInk] = useState<PaletteToken>(value?.kind === "pattern" && value.fg ? value.fg : "gray");
  const [status, setStatus] = useState("");
  const choices = useMemo(() => (tab === "Patterns" ? patternChoices(ink) : tab === "Colours" ? colourChoices() : []), [tab, ink]);
  const photo = value?.kind === "media" || value?.kind === "unsplash" ? value : null;
  return (
    <div data-testid="background-picker" className="space-y-3">
      <MiniTabs tabs={TABS.map((label) => ({ label }))} active={tab} onChange={(label) => setTab(label as Tab)} />
      <ClearRow scope={scope} value={value} onChange={onChange} />
      <p className="text-xs text-[var(--osio-fg-muted)]">Current: {currentLabel(scope, value, inherited)}</p>
      {tab === "Patterns" && <InkRow ink={ink} onInk={setInk} />}
      {tab === "Photos" ? (
        <>
          {photo && <div className="grid grid-cols-4 gap-2"><BackgroundSwatch label={backgroundLabel(photo)} background={photo} selected authority={authority} onSelect={onChange} /></div>}
          <PhotoTab scope={scope} onPick={onChange} onStatus={setStatus} />
        </>
      ) : (
        <div className="grid max-h-72 grid-cols-4 gap-2 overflow-y-auto p-0.5">
          {choices.map((choice) => (
            <BackgroundSwatch key={choice.label} label={choice.label} background={choice.background} selected={isSameBackground(choice.background, value)} authority={authority} onSelect={onChange} />
          ))}
        </div>
      )}
      <p role="status" aria-live="polite" className="min-h-4 text-xs text-[var(--osio-fg-muted)]">{status}</p>
    </div>
  );
}

export default BackgroundPicker;
