# Track H — panels, library, backgrounds, bot files, AI launcher, database attach

*2026-12-06. The user's next wave after launcher L1–L6: "all of that is wrong and destroying the
usability of the app". Evidence: three read-only inventories on develop `9b0ced817` (code map,
grobase source, outside research) and a panel audit on beta. Each unit lands behind the local
gates, in CI's browser image, then develop → beta, with screenshots at three widths.*

## What is wrong today

| # | Problem | Evidence |
|---|---|---|
| 1 | Panels misalign, overlap or clip when used | panel audit (H1 table) |
| 2 | Library shows no media; settings Library tabs never filter; uploads are data URLs in localStorage with no cap | `libraryDatabaseModel.ts:47`, `LibraryPanel.tsx:32,38,71`, `assetLibraryStore.ts:44`, no list route in `scripts/bridge-media.mjs:202` |
| 3 | Bots cannot be personalised: custom agents attach only ≤ 5 built-in skills, no rules or commands; user skills/rules/commands have server CRUD but no client | `services/osionos-ai/src/agents/prefix.ts:79-93`, `routes/table.ts:178-189`, Library "Rule"/"Hook" are inert (`libraryDatabaseModel.ts:59`) |
| 4 | Launcher has no AI, cannot run automations or `ALL_COMMANDS` by name, no aliases or quicklinks | `paletteModes.ts`, `automations/model/types.ts:76-79` |
| 5 | No background anywhere except page covers | `appearance.ts:33-57`, `coverFields.ts:19` |
| 6 | No way to attach an external database; grobase can (9 engines) but osionos has no register/test route | grobase `adapterregistry/models.go:28-36`, `routes/probe.rs`; bridge `bridge-api.mjs:700-716` lists mounts only |
| 7 | Settings: 17 anchors in Preferences, ad-hoc rows beside `SettingRow`, mixed save models | `sections.ts:71-94`, `settingsKit.tsx:39`, `ProfileEditForm.tsx:107` |
| 8 | Bots are static portraits; no cursor, no 3D | `BotTeam.tsx`, `bots.css:84-118`; no three.js in the repo |

## Constraints that do not move

- AI write limits AM1–AM20 and bot-team BT1–BT20 stay binding; the base prompt stays
  non-editable (`.out-of-scope/editable-ai-base-prompt.md`). Anything widening them goes back
  to the devil.
- Storage keys stay `osionos:*`; new keys are additive. Saved choices survive.
- No third-party code or assets without a licence check; no Raycast code or assets.
- Speed is acceptance: entry gzip ≤ +1 KB per unit; heavy features (3D, viewers) are lazy chunks.
- Every heuristic carries a `Caveat:`; every unit ships tests.

## Units

### H1 — Panels (no ruling needed; first)
Fix every defect the beta audit measured: off-viewport, overlap, clipped, popover off its
trigger, horizontal overflow. Root cause at the shared primitive (kit `Popover`/`Modal`/
`PopoverMenu` collision and placement) before any per-panel patch. A reusable e2e check
(`tests/e2e/support/layoutProbe.mjs`) asserts the same measurements for every panel at 1440,
1024 and 390 so regressions stay caught.

### H2 — Library that centralises
- Settings Library tabs filter (All / Images / Video / Audio / Files), counts uncapped.
- Uploads go through the bridge (`POST /api/media/uploads`, existing 50 MiB cap, content-addressed)
  instead of data URLs; existing local assets migrate on first open, data kept on failure.
- New `GET /api/media` (owner-scoped list, paginated) so the Library lists everything the user
  uploaded, covers included.
- A `Media` category and tab in the sidebar Library; a viewer for image, video, audio and PDF
  (browser-native elements; PDF via `<iframe>` of a signed URL), other files download.
- Library tabs for every category that exists (Wiki, App, Code, Folder).

### H3 — Backgrounds everywhere
- One `background` value per scope: workspace default → page override; messenger; sidebar.
  Set from page settings (⋯ → Background) and from Settings → Appearance.
- Sources: a pattern gallery from **Hero Patterns** (CC BY 4.0 — one credits line in
  Settings → About) and **GeoPattern** (MIT, generated from a seed), recoloured by the theme
  tokens; a solid or gradient from the palette; a photo (upload through H2, Unsplash with the
  required photographer credit, Pixabay downloaded and self-hosted).
- Legibility: content sits on a surface card; reduced transparency → opaque; more contrast →
  pattern off. Patterns are CSS `background-image` data-URIs generated at build time.

### H4 — Bot files (per user, per bot)
- Each bot (built-in or custom) owns a set of user files, modelled on Anthropic's conventions:
  `memory.md` (with `@file` imports), `rules/*.md`, `skills/<name>/SKILL.md` (portable subset:
  name ≤ 64, description ≤ 1024, body), `commands/*.md` (`$ARGUMENTS`), a response style, and a
  permissions object (allow / ask / deny per capability).
- Storage: `ai_context_items` gains `agent_id` (nullable = all bots) and `kind` `memory|style`;
  existing caps stay per bot. Built-in bots get an editable per-user overlay; the base prompt
  stays locked.
- The Library opens these as files (Rule/Hook become real); the agent editor lists a bot's files;
  custom agents attach user skills, rules and commands, and pick a robot portrait.

### H5 — AI in the launcher, actions and workflows
- **Tab → Quick AI**: the query goes to the chosen bot in a pushed view, streamed answer,
  ⌘J continues in the full thread.
- **AI Commands** = the bot `commands/*.md` files from H4, with `{selection}` and
  `{argument}` placeholders; run from the launcher.
- **@bot** mentions in the launcher and composer.
- **Run anything**: automations and every `ALL_COMMANDS` entry are launcher rows; aliases
  (exact, rank first) and quicklinks (`{query}` URL template) per user.
- **Workflows**: an automation can be a sequence of commands, triggered from the launcher or a
  shortcut; stored per account (today localStorage only).
- AI-proposed writes show a confirm card with the exact payload; the per-bot permission
  (ask / auto / always) can never exceed AM1–AM20.

### H6 — Attach a database
- Bridge `POST /api/databases` (owner/admin only, tenant from the session) → grobase registry
  through Kong `/admin/v1`; DSN sealed server-side or a Vault `credential_ref`; never echoed or
  logged.
- `POST /api/databases/:id/test` → grobase `/v1/probe` with a short timeout and a rate limit.
- Preconditions: grobase `DATA_PLANE_DIAL_GUARD=enforce` and `DATA_PLANE_PROBE=1` live; a bridge
  host pre-check refusing private/loopback/metadata addresses for every engine.
- External mounts are read-only: `ddl`, `txn` and table writes refused; users are told to supply a
  read-only DB user. Every register, test, schema read and delete is audited.
- Settings → Databases: engine picker (grobase's list), form, Test, then the table browser that
  already exists (`liveMountCatalog`).

### H7 — Living bots: 3D and cursors
- A lazy 3D team view (the robots from the ASAP site, own chunk, never in the entry), with the
  2D portraits as the fallback and for reduced motion.
- Bot cursor in the starter's own view while a run edits (BT12–BT14); peers stay blocked (F3
  step 2 ruling).

### H8 — Settings
- Preferences split into Appearance, Motion, Editing; one row component (`SettingRow`) everywhere;
  instant apply + Undo everywhere except the profile form; `PeoplePeek.tsx` split under 300 lines.

## Order
H1 → H2 → H3 → H4 → H5 → H8 → H6 (after the live grobase preconditions are verified) → H7.

## Done when (each unit)
Gates green in CI's browser image, develop CI green, beta serving the commit, visual check on
beta with the session revoked.
