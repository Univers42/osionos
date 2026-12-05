# 0010. The top-bar search becomes a top-anchored launcher overlay with fuzzy, frecency-ranked results

- Status: accepted (PROCEED-WITH-CONDITIONS)
- Date: 2026-12-05
- Deciders: devil ruling; the builder of feat/launcher carries out LC1–LC24

## Context

- Today the bar is an inline combobox. An empty query shows no results
  (`src/widgets/top-bar/ui/TopBarSearch.tsx:148`), and the input focuses on commit
  (`TopBarSearch.tsx:120-125`).
- The kit Modal centres the dialog vertically, moves focus inside a rAF, and closes on
  any Escape that has not been default-prevented (osionos-ui d000c0f7
  `src/primitives/Modal.tsx:88-91,110,149`).
- The automation dispatcher stands down while an `aria-modal` dialog is open
  (`src/features/automations/model/useAutomationDispatcher.ts:31-33,80`). Automations are
  on by default (`featureFlags.ts:118-119`). The Ctrl+K Ctrl+Z chord is pinned by five
  e2e specs.
- There is no store-wide page-store version (`usePageStore.ts`, only the per-page
  `contentVersion`).
- Sign-out removes only the session key (`useUserStore.ts:233,246`).
- `edit.delete` is a destructive command (`menus/editMenu.ts:35`).
- Unknown when written:
  - the PM14 measuring script, which was not preserved
  - the gates in the worktree, because its submodules are uninitialised

## Decision

The bar opens a top-anchored overlay. Its empty root query shows Suggestions:
favourites and workspace recents, then frecent commands. Results are ranked by a
subsequence filter followed by an fzf-style score on pre-ranked survivors.

Frecency is one decaying float per `kind:id`. It is stored per user and per workspace,
with no query text.

Commands come from a code-only registry with typed icons, and they render as text.
Destructive commands stay behind `>`.

The kit Modal gains an opt-in placement prop, and every existing Modal keeps rendering
exactly as before.

## Alternatives considered

- **Keep the inline dropdown and add ranking only.** This was rejected as the product
  direction (one launcher), not on risk. L2 can still ship on its own.
- **Use the kit Modal unchanged.** Its vertical centring makes the input jump as the
  result count changes (`Modal.tsx:149`).
- **Lazy-load the overlay with no focus shell.** Keys typed during the load land in the
  focused page and sync (`Modal.tsx:88-91`).
- **Truncate to 200 in source order.** On a one-letter query this drops exact and
  frecent hits.

## Consequences

- The builder is on the hook for LC1–LC24 in
  `docs/superpowers/specs/2026-12-05-launcher-ruling.md`. The load-bearing ones are LC2
  (no lost keystroke), LC3 (the chord survives), LC4 (an additive kit change) and LC15
  (no destructive command in root search).
- The rank bench becomes a CI gate at p95 ≤ 4 ms (ci.yml bench list). Its fixture is
  part of the contract.
- Revert is one commit per unit. Removing the launcher leaves a stale
  `osionos:launcher-frecency:*` key, which is harmless.
