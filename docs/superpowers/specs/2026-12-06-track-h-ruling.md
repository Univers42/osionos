# Track H — devil ruling

*2026-12-06 · rules on `2026-12-06-track-h-design.md` (develop 6af19b476). Binding: AM1–AM20,
BT1–BT20, the launcher ruling LC1–LC24 / PM16, `.out-of-scope/editable-ai-base-prompt.md`.
Every evidence line below was read in code; the spec was not trusted.*

## Spec corrections (verified)

| Spec says | Code says |
|---|---|
| uploads "with no cap" | 80-item count cap with **silent drop** past 80 (`src/shared/config/assetLibraryStore.ts` `.slice(0, 80)`); no byte cap |
| PDF via `<iframe>` of a signed URL | `application/pdf` is not in `INLINE_TYPES` (`scripts/bridge-mime.mjs:48-53`) → served `octet-stream` + `attachment` + CSP `sandbox` (`scripts/bridge-storage-core.mjs:84-115`): the iframe downloads |
| grobase "9 engines" | 9 allowed + dynamodb behind a flag (`apps/grobase/src/control-plane/internal/adapterregistry/models.go:28-36`); dial guard wired to **7** (`scripts/verify/m244-dial-guard.sh:78`); mongodb unguarded until SOCKS5 (ADR 0019 Consequences); sqlite and http are not network-dialled by the guard |
| `kind` `memory` | an approved-memory system already exists (`services/osionos-ai/src/memory/repo.ts`, MAX_APPROVED 50, proposal flow C41) — collision |
| `{selection}` / `{argument}` | user commands use one `$ARGUMENTS` (`services/osionos-ai/src/commands/userCommands.ts:32-37`) |
| permission `ask / auto / always` | "always" is defined nowhere in AM1–AM20 |
| uploads "content-addressed" | yes, but the original file name is not stored server-side (`scripts/bridge-media.mjs:145-165`), and uploads land in the chat bucket (`ensureChatBucket`) |

Confirmed as stated: no list route (`bridge-media.mjs:202`); Library tabs hard-coded `All`
(`LibraryPanel.tsx:71`), images capped at 9 (`:32`), data URLs (`:38`); Rule/Hook inert
(`libraryDatabaseModel.ts:47-62`); `AGENT_SKILLS_MAX = 5`, built-ins only (`agents/prefix.ts:79-93`);
context CRUD behind flags (`routes/table.ts:174-190`); automations keyboard-only, localStorage
(`automations/model/types.ts:76-90`); 50 MiB (`bridge-chat-media.mjs:31`); no three.js.

## Assumptions and unknowns

- U1 Whether Chromium/Firefox/WebKit render a PDF inside a document served with CSP `sandbox`. Untested. Chromium's built-in viewer is known to refuse sandboxed frames without `allow-scripts`; treat as FAIL until measured.
- U2 Live grobase `DATA_PLANE_DIAL_GUARD` and `DATA_PLANE_PROBE`: defaults `off` (`dial_guard/mod.rs:46,61`, `config.rs:108`, `routes/probe.rs:42`). Not proven enforce/1 live.
- U3 No connection-level read-only exists in grobase; "read-only" rests on the user's DB grant.
- U4 Whether the Unsplash credit is persisted with a chosen image (`unsplash.ts:97-113` builds it; persistence path unread).
- U5 Hero Patterns / ASAP robot asset licences as actually downloaded (not yet in repo).
- U6 Server-side storage of upload names (none today).

## Steel-man

The plan fixes real, measured defects (silent drop at 80, inert Rule/Hook, unfiltered tabs),
reuses what exists (bridge uploads, content-addressed storage, context CRUD, the guard), keeps
the base prompt locked, puts heavy features in lazy chunks and orders H6 last behind explicit
preconditions. Most units are additive and reversible by revert.

## Risk scores (1 low – 5 high)

| Unit | Blast | Reversibility | Cost on failure | Confidence gap | Worst |
|---|---|---|---|---|---|
| H1 | 3 | 1 | 2 | 2 | blast |
| H2 | 3 | 3 (migration deletes local copy) | 4 data loss / cross-account | 3 | cost |
| H3 | 2 | 1 | 3 licence / CSS injection | 3 | cost |
| H4 | 4 prompt of every run | 2 (migration additive) | 4 prompt injection, AM widening | 3 | blast/cost |
| H5 | 3 | 2 | 4 unconfirmed writes, `javascript:` | 2 | cost |
| H6 | 5 grobase + tenant DBs | 4 (credentials leave the app) | 5 SSRF, writes to customer DBs | 5 | confidence |
| H7 | 2 | 1 | 2 perf | 3 | confidence |
| H8 | 2 | 1 | 2 lost prefs | 1 | cost |

## Verdicts

| Unit | Verdict | Conditions |
|---|---|---|
| H1 Panels | PROCEED-WITH-CONDITIONS | HC1–HC3 |
| H2 Library/media | PROCEED-WITH-CONDITIONS | HC4–HC14 |
| H3 Backgrounds | PROCEED-WITH-CONDITIONS | HC15–HC21 |
| H4 Bot files | PROCEED-WITH-CONDITIONS | HC22–HC33 |
| H5 Launcher AI/workflows | PROCEED-WITH-CONDITIONS | HC34–HC43 |
| H6 Attach a database | **BLOCK** | lift: HC44–HC52 |
| H7 3D + cursors | PROCEED-WITH-CONDITIONS | HC53–HC57 |
| H8 Settings | PROCEED-WITH-CONDITIONS | HC58–HC60 |

## Conditions

### H1
- HC1 Fix lands in the kit primitive (Popover/Modal/PopoverMenu); kit changes additive, no per-panel offsets unless the primitive cannot express it (state why).
- HC2 `layoutProbe.mjs` fails on a seeded overflow (a negative test) — no vacuous pass — at 1440, 1024, 390.
- HC3 LC2/LC3 (Ctrl+K chord, focus return) e2e specs still green.

### H2
- HC4 `GET /api/media` takes owner from the session only; no owner/user/path query param. Test: user B lists only B's objects; unauthenticated → 401.
- HC5 Cursor pagination, page size ≤ 100, rate-limited like uploads.
- HC6 Name/type/origin metadata stored server-side (owner-keyed) or the list shows sha-derived names; state which. Chat attachments are either filtered or labelled.
- HC7 PDF: do not drop `sandbox`/`nosniff` to make it render. Either measure U1 in three engines and ship the iframe only where it renders, or open PDFs in a new tab / download. Never iframe a non-PDF type; type checked from the stored mime and the bytes (`assertBytesMatch`).
- HC8 Viewer URLs are signed (`?exp&kid&sig`) under `MEDIA_URL_ENFORCE=true`.
- HC9 Migration uploads only the active user's entries; `'anonymous'` entries are never uploaded to a signed-in account.
- HC10 A local asset is removed only after a 201 whose `sha256` equals the locally computed sha256; on any failure the data URL stays.
- HC11 Sequential, honours 429/Retry-After (capacity 5 @ 0.5/s ≈ 160 s for 80), resumable, idempotent.
- HC12 Page content and covers that embed data URLs are not rewritten; unsplash/url/preloaded origins are untouched.
- HC13 Replace the silent `.slice(0, 80)` drop with a visible refusal or the server path; the release note says assets dropped before H2 are unrecoverable.
- HC14 Media category/tabs are additive keys under `osionos:*`.

### H3
- HC15 Hero Patterns credit (Steve Schoger, CC BY 4.0 link, "modified: recoloured") in Settings → About; GeoPattern MIT notice shipped. Licence files checked in before any asset (U5).
- HC16 Unsplash: hotlink `images.unsplash.com` only (no self-hosting), fire download tracking on selection (existing route), credit "Photo by X on Unsplash" with utm links, persisted with the value and visible near the background (U4).
- HC17 Pixabay: key stays server-side; bridge fetches only from a host allowlist (`pixabay.com` API, `cdn.pixabay.com` images) with no redirects followed off-list; search results cached 24 h; attribution shown in search; no bulk download. Or drop Pixabay.
- HC18 `background` is a typed union: closed pattern key | palette token | own media path | Unsplash id. No raw URL or CSS string (BT1 analogue); server validates; render via CSSOM with escaped `url()`.
- HC19 The media sign route also signs paths referenced by workspace/page backgrounds, so members can read them under `MEDIA_URL_ENFORCE`; a non-member cannot.
- HC20 Contrast test (WCAG AA on the surface card), reduced transparency → opaque, `prefers-contrast: more` and `forced-colors` → pattern off.
- HC21 CSP: `img-src` covers the sources used; enumerate the delta in the PR (app CSP is Report-Only, `docker/services/node/nginx.conf:9-42`).

### H4
- HC22 Every user file (memory, rules, skills, commands, style) enters the prompt through `quotedData` with the banner; none goes down the raw built-in path (`agents/prompt.ts:43-53`).
- HC23 The built-in "per-user overlay" is quoted overlay data or fork-on-edit (BT6–BT8); the base prompt and data-boundary line stay last and uneditable; a test asserts the line in every assembled prompt.
- HC24 `@file` imports resolve only the caller's own items; no URLs, no pages; depth ≤ 1; total char cap; non-sole-authored content tainted (BT10/AM3).
- HC25 Prompt budget states all-bots + per-bot totals and stays under `PREFIX_MAX`; existing caps (12/10/20/8, rule 1200) apply per bot and in total.
- HC26 Rename `memory` (e.g. `notes`) or reuse `memory/repo.ts`; no second memory system.
- HC27 Style is a bounded text (≤ 1200) or a closed set.
- HC28 Skill name ≤ 64 and description ≤ 1024 enforced in DB CHECK and service.
- HC29 Migration additive: nullable `agent_id`, kind CHECK widened by shape (C1106), new unique index over `(owner_id, kind, coalesce(agent_id,''), slug)` replacing the user-scope one, account-erasure coverage.
- HC30 `agent_id` validated server-side (built-in id or a custom agent the caller can use); agent delete archives its files.
- HC31 Permissions object is tighten-only: deny = hook, ask = confirm card; it can never grant beyond AM17/AM18 or override AM3 taint; stored server-side, never a run body field (AM10). "always" is refused (`.out-of-scope/ai-always-permission.md`).
- HC32 Custom-agent attachments ⊆ the caller's own items; fork tools ⊆ parent (BT9).
- HC33 One audit row per edit (kind, length, digest — as `context/repo.ts`).

### H5
- HC34 Quick AI POSTs only on explicit Tab/Enter on the AI row, never while typing. This amends PM16/LC20/LC22 by name in the PR.
- HC35 Launcher runs have no anchor → manual mode (AM11/AM13); no auto-apply.
- HC36 One placeholder syntax: `$ARGUMENTS` (one) plus `{selection}`; selection is quoted data and tainted unless sole-authored.
- HC37 The AI cannot create or edit workflows, aliases or quicklinks except through a confirm card.
- HC38 Workflow steps are registry commandIds validated at load; unknown dropped with a notice.
- HC39 Destructive commands in a workflow need a confirm; they stay out of root search (LC15); aliases cannot shadow them.
- HC40 No AI step in a workflow auto-writes beyond AM17/AM18.
- HC41 Server sync per account; localStorage store migrated additively, never cleared until the server copy is confirmed.
- HC42 Quicklinks: parse with `URL`, scheme ∈ {https, http}, reject `javascript:`/`data:`/`vbscript:`, `encodeURIComponent` the query, `window.open(u,'_blank','noopener,noreferrer')`; no bridge redirect route.
- HC43 `@bot` ids validated against the roster (LC22); confirm card shows the exact payload.

### H6 — BLOCK; lifted only when all hold
- HC44 Live evidence (env names + values for these two flags only, no secrets) that grobase runs `DATA_PLANE_DIAL_GUARD=enforce` and `DATA_PLANE_PROBE=1`.
- HC45 Engines limited to the seven guarded adapters; mongodb, sqlite (a file path on the grobase host) and http refused until guarded.
- HC46 Read-only enforced server-side, not by the user's grant: per-engine read-only session/transaction or a statement allowlist; a test proves a write fails with a read-write user.
- HC47 The bridge pre-check is advisory; the authority is grobase's pinned dial (no resolve-then-dial TOCTOU in the bridge).
- HC48 Tenant from the session; owner/admin role checked server-side; a test that tenant A cannot test/list/delete tenant B's database.
- HC49 Kong `/admin/v1` credential scope documented and least-privilege; it never reaches the client.
- HC50 DSN sealed or `credential_ref`; redaction tested in error bodies, bridge logs and grobase logs.
- HC51 Test route: timeout ≤ 5 s, rate limit per user and tenant, audited.
- HC52 Re-submit to the devil with the evidence before code.

### H7
- HC53 3D is a lazy chunk; entry gzip delta ≤ +1,024 B measured; chunk size stated.
- HC54 Licences: three.js MIT notice; ASAP robot assets proven own/licensed (U5).
- HC55 No WebGL or `prefers-reduced-motion` → 2D portraits; render loop paused when hidden/offscreen.
- HC56 Frame budget measured (p95 frame time) on the beta harness.
- HC57 Cursor follows BT12–BT14 (starter's stream only, test-proven; separate from member cursors); peers stay BLOCKED (BT15–BT17).

### H8
- HC58 Existing `osionos:*` keys and saved values unchanged; a migration test loads old state.
- HC59 Instant apply + Undo never writes a partial profile; profile form keeps explicit save.
- HC60 `PeoplePeek.tsx` (408 lines) split with no behaviour change (tests before and after); old Preferences anchors/deep links still resolve.

## Records

- ADR `docs/adr/0011-track-h-ruling.md`.
- `.out-of-scope/ai-always-permission.md`, `.out-of-scope/external-database-writes.md`.
