# Writes to an attached external database are out of scope

- Decided: 2026-12-06 · by devil (Track H ruling, H6)
- Holds while: grobase has no connection-level read-only enforcement for tenant mounts.

## The concept

Let osionos users run DDL, transactions or table writes against a customer database attached through grobase (H6).

## Why not

- grobase enforces no read-only mode per connection; the only barrier would be the DB user the customer supplies. One read-write user turns osionos into a write path into a customer's production database, from a browser session.
- Data loss there is irreversible from our side and lands on a third party.
- What would have to change: grobase enforces read-only per engine (read-only session or transaction, or a statement allowlist) with a test that a write fails under a read-write user, and a separate ruling admits a scoped write capability with audit and undo.
