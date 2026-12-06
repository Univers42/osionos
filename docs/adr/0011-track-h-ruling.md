# 0011. Track H proceeds under conditions; attaching an external database is blocked

- Status: accepted (H1–H5, H7, H8 PROCEED-WITH-CONDITIONS; H6 BLOCK)
- Date: 2026-12-06
- Deciders: devil ruling (`docs/superpowers/specs/2026-12-06-track-h-ruling.md`)

## Context

- Local uploads are data URLs, capped at 80 with a silent drop (`src/shared/config/assetLibraryStore.ts`); no list route (`scripts/bridge-media.mjs:202`).
- PDF is not an inline type (`scripts/bridge-mime.mjs:48-53`); served objects carry CSP `sandbox` (`scripts/bridge-storage-core.mjs:84-115`).
- Built-in agent text is injected raw, custom text quoted (`services/osionos-ai/src/agents/prompt.ts:43-53`); a memory system already exists (`services/osionos-ai/src/memory/repo.ts`).
- grobase dial guard and probe default off (grobase `dial_guard/mod.rs:46,61`, `config.rs:108`, `routes/probe.rs:42`, ADR 0019); the guard covers 7 adapters (`scripts/verify/m244-dial-guard.sh:78`) of 9+1 allowed engines (`adapterregistry/models.go:28-36`); no connection-level read-only exists.

## Decision

Ship H1–H5, H7, H8 under HC1–HC43 and HC53–HC60. H6 does not start until HC44–HC51 hold and the devil re-rules (HC52).

## Alternatives considered

- **Ship H6 with "supply a read-only user".** The guarantee then rests on a customer's grant; one misconfigured user makes osionos a write path into their database. Rejected.
- **Bridge-only SSRF pre-check.** Resolve-then-dial in the bridge is a DNS-rebinding window; grobase's pinned dial must be the authority.
- **Make PDF inline without sandbox.** Re-opens script execution in a same-origin-served file. Rejected.
- **Per-bot "always" permission.** Widens AM17/AM18; rejected (`.out-of-scope/ai-always-permission.md`).

## Consequences

- Conditions HC1–HC60 are the builder's acceptance criteria.
- H6 stays blocked; external databases stay read-only by design (`.out-of-scope/external-database-writes.md`).
- PM16/LC20/LC22 are amended only by HC34 (explicit Tab/Enter sends Quick AI).
