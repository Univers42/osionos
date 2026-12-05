# ASAP: usability, rebrand and bot team — roadmap

*2026-12-05. What blocks users today, and the ordered units that fix it. Each unit lands
behind the local gates (`quality`, canvas, bridge, e2e) with before/after screenshots.*

Evidence: six read-only audits on develop `bcc18b93d` (screenshots, code usability, AI
service, AI client, preferences/brand plumbing, the ASAP site in prismatica `origin/main`).
Counts marked (H) are regex heuristics.

## What is wrong today

| # | Problem | Evidence |
|---|---|---|
| 1 | The shell reads as an IDE: ~22 unlabeled rail icons, a File/Edit/Terminal menubar, five competing regions on the default screen | screenshots 02, 20, 23 |
| 2 | A new user is not guided: onboarding opens only from the account switcher; half the welcome screen is empty | `UserSwitcherPanel.tsx:128`, `WelcomeRecents.tsx:37` |
| 3 | The UI kit exists but is bypassed: 1,109 raw `<button>` in 473 files, 33 menu components, 42 hand-rolled overlays (23 never focus, 37 never restore) (H) | code audit |
| 4 | No identity: no logo in the app, one hard-coded mark on the portal, the name is a literal on ~182 display lines, no brand constant | `Portal.tsx:7-12`, `tabTitle.ts:19` |
| 5 | Failures look like silence: no error/retry/loading in the assistant widget; search with 0 results renders nothing | `widgets/agent-conversation`, `SearchResults.tsx:25` |
| 6 | Destructive actions say "can't be undone" although an undo-toast pattern exists; settings mix instant-apply and Save | `ConfirmDeleteModal.tsx:51`, `ThemeActions.tsx:69` |
| 7 | Each appearance preference is declared in eight places; appearance does not sync across devices | `appearance.ts`, `index.html:41-65`, `theme.ts:210-214` |
| 8 | The assistant is one voice: agents exist (4 built-in + custom rows) but events carry no agent identity, personas are code constants, no portrait, no visible work | `agents/builtins.ts:142`, `runs/upstream.ts:154`, `AgentAvatar.tsx:17` |

## Constraints that do not move

- **Identifiers are not renamed.** `osionos:*` storage keys, `--osio-*` tokens, env names and the
  service-worker cache name live in users' browsers; only display strings change.
- **Saved choices survive.** Themes and palettes are keyed by id; a new default applies to
  users who never chose one.
- **AI write limits stay as ruled** (ai-modes AM1–AM20): auto-apply only `add_blocks`,
  `rename_page`, `create_page`; per-user allowlist; 13 checks; taint. No bypass mode.
  Anything that widens them goes back to the devil first.
- **Speed is acceptance.** No three.js in the app bundle; every unit states its bundle delta
  and keeps interaction work inside a frame.
- **Nothing hard-coded.** Brand, bots, preferences and motion are data or tokens.

## Units, in order

### A — Brand (visible, low risk)
- **A1 Brand module.** One `brand` source (product name, assistant name, tagline, mark
  component); display strings read it. Done when `rg` finds no display literal of the name
  outside the module and its tests.
- **A2 Logo.** SVG rebuild of the Orbit mark and wordmark (gradient A, orbit ring, spark);
  favicon, manifest, PNG app icons, portal, rail top-left, gate screens.
- **A3 ASAP theme.** Near-black ground `#07080A`, cobalt accent `#2340C8`/`#8EA2FF`, glass
  pane + glow tokens, Schibsted Grotesk + IBM Plex Mono, the spring motion tokens. Ships as a
  theme first; becomes the default for new users after the shell units.
- **A4 Bot portraits.** Render the eight robots once from the site's `agent3d.js`, ship as
  images; `BotPortrait` with the monogram fallback.

### B — Blockers (≤ 1 day each)
- **B1** First run: open onboarding when the account has no pages; starter kits in the empty
  welcome half.
- **B2** Assistant error/retry/pending states; search empty state; hover-only actions get
  `focus-within` and a touch rule; the native `confirm` becomes the kit modal.
- **B3** Delete → soft delete + Undo toast; settings → instant apply + Undo.

### C — Shell (structural, highest user impact)
- **C1 Rail:** 6–8 labeled destinations + More, clear active state.
- **C2 Top bar:** menubar only in workbench mode; right cluster = Ask, Share, More; logo.
- **C3 Workspace switcher:** search, recents, distinct avatars, owner/role line.
- **C4 Database toolbar and grid:** Filter/Sort/New + More, no clipped primary action,
  right-aligned tabular numerals.
- **C5 Assistant thread:** centred 680–720 px column, auto-titled history, agent picker
  separated from history.

### D — One kit
- **D1** Lint ratchet: no new raw `<button>` or hand-rolled overlay in `features/` and
  `widgets/`; migrate folder by folder; the database package re-exports kit primitives.

### E — Preferences
- **E1** Appearance registry: one declaration per axis generates types, defaults, parser,
  attribute map, the pre-paint script and the settings row.
- **E2** Appearance syncs through `/api/preferences`.

### F — Bot team (devil ruling before code)
- **F1 Identity.** `portrait` + `tint` on agents; the agent stamped on `run.started` and run
  events; `AgentAvatar` renders the portrait.
- **F2 Definitions in the library.** Built-in personas and the base prompt become seeded,
  editable rows; Library agent rows open the editor; "Agent" in New; skills and rules stay
  user-owned context items, edited from the Library.
- **F3 Visible work.** A progress event and a block id on `write.applied`; a bot cursor and
  edit flash in the collab layer, first in the starter's view, then for peers.
- **F4 Team runs.** Handoff between agents (the 2–3 agent panel exists client-side).

## Order
A1 → A2 → B1 → B2 → A3 → A4 → F1 → C1 → C2 → C3 → C4 → C5 → B3 → E1 → E2 → F2 → F3 → D1 (ratchet runs alongside) → F4.
