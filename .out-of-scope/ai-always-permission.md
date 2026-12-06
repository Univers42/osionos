# An "always" per-bot AI permission is out of scope

- Decided: 2026-12-06 · by devil (Track H ruling, HC31)
- Holds while: AM17/AM18 are the closed allowlist of auto-applied AI writes.

## The concept

Track H's per-bot permissions offered `ask / auto / always`, where "always" would let a bot apply its writes with no confirm card.

## Why not

- "always" is defined nowhere in AM1–AM20. Anything past AM17's closed auto set (add_blocks, rename_page, create_page) and AM18's per-user allowlist is a widening the AI-modes ruling refused.
- A permissions object stored per bot that grants more than AM is a second, weaker source of truth for what the AI may do.
- What would have to change: AM17/AM18 are re-ruled to include a named capability with undo and provenance (AM3), and "always" maps onto that capability exactly.
