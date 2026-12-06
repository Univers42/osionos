# Launcher — one bar that finds and does everything

*2026-12-05. Turns the top-bar palette into a centred launcher modelled on Raycast's design
and purpose. Our own code: no Raycast code, assets or extensions ship (user decision,
2026-12-05). Extends the existing palette; the palette-modes ruling PM1–PM17 stays binding
except where a unit below names an amendment.*

## Why

The product's concept is one search bar that does everything. Today's bar
(`widgets/top-bar`, mapped at HEAD `cf002c80c`) is a 576 px dropdown with three problems:
- **It finds things badly.** Title substring only (`search.ts:35`), no fuzzy match (`drk`
  finds nothing), no recents or frecency, and commands are missing from plain search.
- **It can only open things.** One action per row (`run(): void`), no secondary actions, no
  form or view inside the bar.
- **It hides its own power.** An empty query shows nothing (`TopBarSearch.tsx:148`), rows
  have no icon or section, and features cannot contribute commands without editing
  `usePaletteSources.ts:21-23`.

## What we take from Raycast (behaviour, not code)

| Raycast behaviour | Ours |
|---|---|
| Centred floating window, one big input | Overlay on the kit `Modal`, glass surface, ASAP tokens |
| Root search mixes everything, ranked | Pages, commands, settings, people and messages in one ranked list |
| Learns what you use | Frecency per workspace (local, never synced in v1) |
| Rich rows: icon, title, subtitle, accessories | `icon`, `section`, `accessories` on `PaletteResult` |
| Sections (Suggestions, Commands…) | Grouped rendering; empty query = Suggestions |
| Action panel on ⌘K | Each row lists actions; Enter = first, ⌘K = the panel |
| Push a view inside the window | Navigation stack: Esc / Backspace-on-empty pops |
| Fallback commands | "Create page 'x'", "Ask Binocle 'x'", "Search messages for 'x'" |
| Inline answers | Calculator row (own parser, no `eval`) |
| Extensions contribute commands | A registry features register into, as data |
| Shortcut footer | Primary action + "Actions ⌘K" always visible |

## Units (each lands behind the local gates, then develop → beta)

### L1 — Presentation
- ⌘K and a click on the top-bar field **grow the field in place** (ADR 0012, amending the
  centred overlay of ADR 0010): sideways from its centre up to 680 px, clamped between the
  menubar and the viewport edge, with the list (max 60 vh) dropping beneath it. Built on the
  kit `Modal` primitive (portal, `aria-modal`, Esc, focus restore). The top-bar field is a
  trigger showing the shortcut.
- Rows: icon slot (20 px), title, muted subtitle, right accessories (type label, shortcut,
  date). Sections with sticky headers. Footer: primary action label + `Actions ⌘K`.
- **Empty query shows Suggestions** (recent pages from the page store `pg:recents`, then the
  top frecent commands). *Amends PM11:* the hint moves to the footer; loading and error rows
  stay as ruled.
- Keys: ↑↓ wrap, Home/End, Tab cycles sections, Enter runs, Esc closes. Combobox ARIA kept.
- Motion: a `clip-path` grows from the field's rect with `--osio-spring-smooth`; close shrinks
  an inert shell back into the field; each starts from the live clip, so it is interruptible.
  Reduced motion: the field snaps, the list crossfades. No animation on list navigation
  (frequency rule).
- Phone: the Search tab renders the same list full-height; no overlay.
- **Bundle:** the overlay and its lists are a lazy chunk loaded on first ⌘K or on idle
  after sign-in; entry delta ≤ 1 KB gzip, proven by the PM14 method.

### L2 — Ranking
- `launcher/rank.ts`: two stages, our own code. Stage 1: a lowercase subsequence filter over
  precomputed `title + keywords + aliases`. Stage 2: an fzf-style alignment score on at
  most 200 survivors (algorithm from fzf FuzzyMatchV2, MIT, reimplemented: match +16, gap
  start −3, gap extension −1, word boundary +8, camel/digit +7, consecutive +4, first
  char ×2). Sort by the tuple `(exactAlias, aliasPrefix, matchScore, frecency)`. Items never
  used keep source order.
- `launcher/frecency.ts`: Firefox's published model (exponential decay, 30-day half-life),
  stored as one number per item, `f = now + ln(S)/λ` with `S = e^(λ(f−now)) + 1` on each
  pick. That needs no decay job and one float per entry. Per workspace, capped at 300 (drop
  the lowest `f`), under a new `osionos:launcher-frecency:<workspaceId>` key. Corrupt JSON
  → empty, never throws. Holds item ids only, never query text.
- Pinned favourites (`pinnedIds`) lead the empty-query Suggestions.
- Root search ranks pages, commands, settings and people together; prefixes
  (`> : / @ # ?`) stay as filters (PM1–PM4 unchanged, PM4's network rules unchanged).
- The index is built once per open and memoised on the page-store version, not per keystroke.
- **Budget:** rank 5,000 pages + 400 commands in ≤ 1 ms p95 (gate at 4 ms on CI) per keystroke on the CI runner
  class (`tests/bench/launcherRank.bench.mjs`, artifact committed with the command).

### L3 — Action panel
- `PaletteResult.actions?: LauncherAction[]`; the first is the Enter action.
- Pages: Open, Open in split, Copy link, Rename (pushes a view), Add to favourites.
  Delete is excluded until B3 (soft delete + Undo) lands.
- ⌘K while open toggles the panel; the panel filters as you type.

### L4 — Views inside the bar
- `usePalette` gains a stack of views; `refine` becomes a pushed view (the `:Theme ` drill-in
  migrates; PM9/PM10 behaviours preserved).
- First views: Create page (title + location), Quick capture (the `QuickCaptureModal`
  form, reused), Page preview (read-only first blocks), Settings drill-in.

### L5 — Fallbacks and inline answers
- When the query has text, the end of the list always offers: Create page "x", Ask Binocle
  "x" (fills the composer, unsent — PM16), Search messages (only when PM3 allows `#`).
- Calculator: `launcher/calc.ts`, a recursive-descent parser for `+ − × ÷ % ^ ( )` and
  decimals; Enter copies the result. No `eval`, no `Function`.

### L6 — Contribution registry
- `launcher/registry.ts`: `registerCommands(source: { id, load: () => Promise<LauncherCommand[]> })`.
  The three hard-coded loaders migrate to it; menus register the same way.
- `LauncherCommand` = `{ id, title, keywords?, icon?, section, run | view, actions?, when? }`.
  Keywords are no longer dropped (`commands.ts:26` fix). Bots register "Ask <bot>" commands
  from the bot roster.

### Later, not in this spec
- Per-command custom hotkeys (via the automations `shortcut()` records).
- Desktop global shortcut: the desktop shell code is not in this repo (`rg globalShortcut`
  finds nothing); needs its own design.
- Units and dates in inline answers; clipboard history; snippets.

## Constraints that do not move

- No Raycast code, icons, artwork or exact layout. Icons come from our set.
- AI write limits (AM1–AM20) unchanged: launcher Ask rows only fill the composer.
- Storage identifiers stay `osionos:*`; the new frecency key is additive.
- Speed is acceptance: the L2 budget and the L1 bundle delta are gates, not goals.
- Every unit keeps the existing palette tests green; tests that pinned the old inline
  dropdown are updated in the same commit with the reason.

## Done when

Each unit: canvas + e2e green, screenshots at three widths in light and dark, axe clean
(PM17), develop CI green, beta serving the commit, visual check on beta.
