# Ruling: launcher (osionos feat/launcher, base cf002c80c)

Ruled 2026-12-05 by devil, on the spec `2026-12-05-launcher-design.md` including the
coordinator's L2 rewrite (two-stage rank, Firefox frecency, 1 ms / 4 ms budget). Binding
prior: palette-modes PM1–PM17. Claims checked against the code with `rg` at cf002c80c;
the kit Modal was read at the pinned osionos-ui commit d000c0f7.

**VERDICT: PROCEED-WITH-CONDITIONS for every unit L1–L6 (LC1–LC24). Nothing is BLOCKED
as long as the conditions hold. Two spec claims are false (F7, F8).**

## Steel-man

The bar is already the single entry point, with prefix modes, lazy sources and a
combobox wired for ARIA (TopBarSearch.tsx:163-182). The launcher changes how results
look, how they rank and what a row can do. It adds no server surface. The only new
stored state is one additive localStorage key holding ids, never query text. Fuzzy
ranking with frecency is well understood (fzf V2, Firefox). The calculator uses a parser
instead of `eval`. Every unit is client-only and can be reverted with one commit.

## Assumptions and unknowns (externalised)

- A1. The kit `Modal` can host the launcher. It is only partly true: Modal.tsx centres
  the dialog vertically (`items-center`, line 149) and offers fixed sizes (md = 672 px).
  The launcher needs a top-anchored placement and a 680 px width, which means an additive
  change to a shared library.
- A2. The page store has a version to memoise on. **False.** No store-wide version or
  revision field exists. `contentVersion` is per page (usePageStore.ts:402).
- A3. The PM14 method can be re-run. UNKNOWN: `pm14.sh` lived in a session scratchpad
  and is not in /mnt/storage/dlesieur/scratch/palette-modes/.
- A4. The gates can run in this worktree. **No:** all 8 submodules are uninitialised
  (`git submodule status` shows `-`), so tsc, the build and e2e cannot run here yet.
- U1. Whether `crypto.randomUUID` (Modal.tsx:78) is reached from a non-secure origin.
  It throws there. All modals already share this behaviour, and every known origin is
  https or localhost, so this is not a condition.

## Risk

| Axis | Score | Why |
|---|---|---|
| Blast radius | 3 | Top bar on every screen; the shared kit Modal; the automation dispatcher; about 22 e2e files resolve the bar by name |
| Reversibility | 2 | Client-only; the new storage key is additive |
| Cost on failure | 3 | Keystrokes can land in a synced page (F1); Enter on a fuzzy match can run Edit › Delete (F6) |
| Confidence | 3 | A2 and A3 are false or unknown; the chord break (F2) is not mentioned in the spec |

Worst: blast radius, cost and confidence (3).

## Findings nobody mentioned (evidence)

- F1. **Keystrokes go to the editor while the overlay loads.** L1 loads the overlay
  lazily on the first ⌘K, and Modal moves focus inside a rAF (Modal.tsx:88-91). Until
  then the previously focused editable keeps focus, so typing "drk" right after ⌘K puts
  the characters into the page, and the outbox syncs that edit. Today's input is eager
  and focuses on commit (TopBarSearch.tsx:120-125).
- F2. **The Ctrl+K Ctrl+Z zen chord breaks.** Automations are on by default
  (featureFlags.ts:118-119). The dispatcher returns before the chord's step 2 whenever an
  `aria-modal` dialog is open (useAutomationDispatcher.ts:31-33,80; dispatchGuards.ts:29).
  The launcher is that dialog. Six chord uses in five specs depend on it:
  workbenchDock:91, surfaceStyles:253, calmCanvas:76 and 101, surfaceGlass:126,
  paneZoom:182.
- F3. **⌘K-while-open (L3) wipes the query** when automations are off.
  useTopBarHotkeys calls `openSearch()` (usePalette.ts:39,60), which sets `query` to
  `literalQuery("")`.
- F4. **Escape is handled twice.** Modal closes on any Escape that has not been
  default-prevented (Modal.tsx:110). L4's "Esc pops a view" therefore needs an explicit
  `preventDefault`, or the whole overlay closes.
- F5. **The 200-survivor cap truncates in source order.** A one-letter query passes
  most of the 5,000 pages through stage 1. Cutting at 200 before scoring can drop an
  exact title or the most frecent page.
- F6. **Root search makes Edit › Delete reachable with plain text.** `edit.delete`
  (editMenu.ts:35) deletes the live block selection. Today it needs the `>` mode; in root
  search, "del" + Enter can rank it first.
- F7. **False claim:** "Keywords are no longer dropped (commands.ts:26 fix)". MenuAction
  has no `keywords` field (menuTypes.ts:21-33), and the extra commands already carry them
  (settingsCommands.ts:39,47; layoutPaletteCommands.ts:66,76,86). This is new surface,
  not a fix.
- F8. **False claim:** "memoised on the page-store version" (see A2).
- F9. **L1 depends on L2.** Its empty-query Suggestions include "top frecent commands",
  which needs `frecency.ts` from L2. Favourites live in `store/favorites/favoritesStore.ts`;
  no `pinnedIds` exists.
- F10. **Shared browser.** Recents and frecency survive sign-out: sign-out removes only
  the session key (useUserStore.ts:233,246). A key scoped by workspace alone shows user
  A's usage pattern to user B on the same browser.
- F11. **The calculator steals numeric titles.** "2026-12-05" evaluates to 2009. If the
  calc row comes first, Enter copies a number instead of opening the page.
- F12. **Nested Modal.** QuickCaptureModal wraps the kit `<Modal>` (QuickCaptureModal.tsx:61).
  Reusing it inside the launcher would stack two modals.
- F13. **The bench file does not fit the harness and would not be a gate.** The spec
  names `tests/bench/launcherRank.bench.mjs`. The harness is `.bench.ts` with p95 per
  operation (tests/bench/harness.ts:34). CI runs only the bench files it names
  (ci.yml:289).

## Verdict per unit

| Unit | Verdict | Conditions |
|---|---|---|
| L1 Presentation (+ PM11 amendment) | PROCEED-WITH-CONDITIONS | LC1–LC10 |
| L2 Ranking + frecency | PROCEED-WITH-CONDITIONS | LC1, LC11–LC16 |
| L3 Action panel | PROCEED-WITH-CONDITIONS | LC17 |
| L4 Views | PROCEED-WITH-CONDITIONS | LC18 |
| L5 Fallbacks + calculator | PROCEED-WITH-CONDITIONS | LC19–LC20 |
| L6 Registry | PROCEED-WITH-CONDITIONS | LC21–LC23 |
| All | — | LC24 |

**Order:** L1 → L2 → L5 → L3 → L4 → L6. L5 depends only on L2, so it moves up. L6
must not change behaviour (LC23).

**Can L1 and L2 ship separately?** Yes, if two things hold:
- L1 changes no ranking and its Suggestions do not need frecency (LC7).
- L2 changes no DOM, and every ordering test changes in the L2 commit only (LC15).

## Conditions (acceptance criteria)

- LC1. The gates run first. Initialise the submodules in the worktree (they are empty
  today), and commit the entry-gzip measuring script (the PM14 method) to the repo. Every
  number in a PR cites that script.
- LC2. No keystroke is lost or misrouted (F1). ⌘K moves focus off the editable
  synchronously, through an eager input shell or a blur plus a key buffer, before the
  chunk resolves. Keys typed during the load go into the query. E2e: delay the chunk by
  500 ms, press Control+k, then `keyboard.type("drk")` at once. Assert the query is "drk"
  and the page body is unchanged.
- LC3. The zen chord survives (F2). The five specs above pass unmodified. The dispatcher's
  modal guard lets a pending chord's step 2 resolve when the only open modal is the
  launcher.
- LC4. The kit Modal change is additive (A1). Add an opt-in placement or width prop in
  osionos-ui. The default rendering of every existing Modal stays byte-identical. Push the
  submodule commit before pinning it. The input is top-anchored, and its bounding-box y
  stays the same with 0, 1 and 20 results (e2e).
- LC5. Accessibility.
  - Exactly one combobox named "Search pages or run a command", and it lives inside a
    labelled dialog.
  - The trigger is a button with `aria-haspopup="dialog"` and `aria-keyshortcuts`.
  - Section headers are not options.
  - Option ids are keyed by result id.
  - Focus returns to the pre-⌘K element and its caret (e2e).
  - Axe is clean in light and dark, with an empty query and with a typed query (extend
    a11yAudit.spec.mjs).
- LC6. Escape order (F4). Escape first closes the panel, then pops a view, and only then
  closes the launcher. Each inner step calls `preventDefault`. A backdrop click closes the
  launcher. useCloseOnOutsidePress (TopBarSearch.tsx:94) does not run on the overlay path.
- LC7. The PM11 amendment is accepted for root search only. Every prefix mode with an
  empty term still shows its hint (PM11 stands).
  - Suggestions list only ids that resolve now in the active workspace's store or command
    list. They render live titles, never stored ones.
  - Archived pages are dropped (withoutArchived).
  - Recents are filtered by workspaceId.
  - In L1, Suggestions are favourites followed by recents. Frecent commands join in L2 (F9).
- LC8. On a phone the launcher mounts no Modal, so there is no `aria-modal` and no body
  lock. The phoneEntryPoints spec and phoneNav pass.
- LC9. Bundle: the entry gzip delta is ≤ 1,024 B, measured with the LC1 script, with the
  numbers before and after. Also report the Control+k timing from
  perf/interactions.spec.mjs:158 before and after, warm and cold chunk.
- LC10. The e2e files that resolve the bar by name are retargeted in the L1 commit, with
  the reason. None is deleted or skipped. Reduced motion means fade only, tested with
  `emulateMedia`.
- LC11. The cap keeps the best candidates (F5). When more than 200 items survive, order
  them by (exactAlias, aliasPrefix, frecency) before the cut. Test: 5,000 pages starting
  with "d", plus a page titled exactly "d" and a frecent page. For the query "d", both
  are in the top rows.
- LC12. The bench is a real gate (F13).
  - File: `tests/bench/launcherRank.bench.ts`, on harness.ts.
  - Fixture: seeded, 5,000 pages and 400 commands.
  - Queries: 1, 3 and 8 characters, a no-match and a one-typo query.
  - Gate: p95 ≤ 4 ms, and the file is added to the CI bench step (ci.yml:289).
  - The 1 ms local figure is a reported target, not a gate.
  - The index build is measured on its own and reported.
- LC13. The memo key is the `pages` map reference (A2), or a store counter added in its
  own commit with a test.
- LC14. Frecency storage.
  - Key: `osionos:launcher-frecency:<userId>:<workspaceId>`, or a purge on sign-out (F10).
  - Entries are keyed `kind:id`, so page and command ids cannot collide.
  - A non-finite `f`, or an `f` more than a year ahead of now, drops that entry.
  - A corrupt blob reads as empty.
  - Writes go through `noticingWriter` (pageStore.helpers.ts:152), so a quota error never
    throws. Write on a pick, never on a keystroke.
  - Cap: 300 entries, evicting the lowest `f`.
  - The code carries a `Caveat:` line on multi-tab last-writer-wins.
  - Canvas tests: corrupt JSON; NaN, Infinity and string values; a quota throw; the 301st
    entry; two picks checked against the closed form.
- LC15. Root-search safety (F6). Commands never outrank an exact or prefix page-title
  match unless they have an exact alias or a frecency score. Destructive commands
  (`edit.delete`, and anything flagged `destructive`) appear only in the `>` mode. The
  existing ordering tests (matchCommands, searchPages) change in L2 only.
- LC16. The PM4 network table still holds. Re-run the request-recording e2e.
- LC17. ⌘K while the launcher is open toggles the panel in both automation flag states,
  and never resets the query (F3). The panel is part of the same dialog. Copy link
  handles a clipboard rejection with a toast.
- LC18. View stack.
  - Backspace pops a view only when the input is empty and the caret is at 0.
  - Each push and pop is announced in the live region.
  - The PM9 and PM10 tests pass.
  - Quick capture reuses the form, not the `<Modal>` wrapper (F12). Extracting the form is
    its own refactor commit.
  - Page preview mounts no editor and writes nothing to the outbox.
- LC19. The calculator (F11).
  - Limits: at most 128 characters and a nesting depth of 32.
  - Grammar is written down: unary minus, right-associative `^`, a defined meaning for
    `%`, ASCII and Unicode operators.
  - A non-finite result shows no row. Results are formatted to 12 significant digits.
  - The row is never the Enter default while a page title matches. Test: a page titled
    "2026-12-05", then Enter, opens the page.
  - Canvas table: 10,000 `(`, `9^9^9`, `1/0`, `0.1+0.2`, `2^-1`, `--1`.
  - No eval and no Function: eslint `no-eval` and `no-new-func`, plus an `rg` check in the
    PR.
- LC20. Fallback rows.
  - "Ask Binocle 'x'" meets PM16: no POST to the run endpoint and no pageId.
  - "Create page 'x'" runs only when its own row is chosen, never as the default while
    other rows exist.
  - "Search messages" appears only when PM3 allows `#`.
- LC21. The registry is code-only (L6).
  - `load` is an in-repo function. No URL or data-derived `import()` specifier.
  - `icon` is a key from our icon set (a typed union), never a URL or markup.
  - Titles render as React text. Match highlighting is built from React nodes, and `rg`
    finds no `dangerouslySetInnerHTML` under the launcher.
  - A rejected source is isolated, as with allSettled today (usePaletteSources.ts:21-31).
  - For duplicate ids, the first registration wins, with one warning.
  - A `when` predicate that throws hides its command.
- LC22. "Ask <bot>" rows render the bot name as text. They validate the bot id against
  the roster and fill the composer unsent (AM1–AM20, PM16).
- LC23. The registry migration changes no behaviour. A canvas test snapshots the set of
  command ids before and after. The keyword change is described as new surface, not as a
  fix (F7).
- LC24. Every unit passes the full gate:
  - TopBarSearch.tsx and every new file stay at 300 lines or fewer.
  - tsc, and eslint with `--max-warnings 0`.
  - Canvas and e2e tests green.
  - Screenshots at three widths, in light and dark.
  - Develop CI green, then a visual check on beta.

## Records

- ADR: `docs/adr/0010-launcher-centred-overlay.md` (gates 2 and 3: the shared kit Modal
  and the PaletteResult contract; verdict is not PROCEED).
- Out of scope: `.out-of-scope/destructive-commands-in-root-search.md`.
