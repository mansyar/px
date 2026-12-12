## Summary

`px_inspect_pixels` (MCP) and its `inspect-pixels` CLI mirror now answer
tile-addressed queries: `--layer/--tile-col/--tile-row/--sub-rect` (MCP:
`layer`, `tile_col`, `tile_row`, `sub_rect`) resolve one tilemap cell's
identity — explicit source part/index, or auto terrain + RM-9 neighbor mask —
together with its rendered pixels. No new MCP verb (tool count stays 17),
non-tile payloads unchanged, and every invalid address (out-of-grid,
non-tilemap layer, unknown layer, PNG tile addressing, malformed or
out-of-cell sub-rect) is a structured `E_*` error — never clamped, never
fabricated.

## Track

- **ID:** `20261212-tilemap-inspection`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261212-tilemap-inspection/spec.md`](conductor/archive/20261212-tilemap-inspection/spec.md)
- **Plan:** [`conductor/archive/20261212-tilemap-inspection/plan.md`](conductor/archive/20261212-tilemap-inspection/plan.md)
- **Review:** [`conductor/archive/20261212-tilemap-inspection/review.md`](conductor/archive/20261212-tilemap-inspection/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Core + MCP | `px_inspect_pixels` answers tile-addressed queries (identity + pixels) | verified | `1ddedc5` | Inventory/pin committed before code (`verification/phase-1.md` §§C–H); additive `resolveAutoTileCell` export exposes the RM-9 neighbor mask; declared `test/mcp/**` deviations |
| 2: CLI Mirror + Proofs | CLI flags mirror MCP exactly; byte-identity audit; end-to-end scenario | verified | `e095336` | Goldens + `test/art/scores.json` byte-identical vs base; scripted MCP+CLI scenario deep-equal |

## Requirements

- [x] `FR-1` — Tile-addressed inspection on MCP + CLI (explicit and auto cells) (test: `test/integration/inspect-tile-scenario.test.ts`)
- [x] `FR-2` — Resolved identity plus pixels (explicit: source/index; auto: terrain/mask) (test: `test/unit/inspect-tile.test.ts`)
- [x] `FR-3` — Recipe and PNG inputs; PNG tile addressing is a structured error; pixel addressing unchanged (test: `test/integration/inspect-tile.test.ts`)
- [x] `FR-4` — Structured `E_*` errors naming bounds for OOB / non-tilemap / unknown layer; never clamped (test: `test/unit/inspect-tile.test.ts`)
- [x] `FR-5` — Additive only: goldens and `test/art/scores.json` byte-identical, no new MCP verb (test: `test/integration/inspect-tile-cli.test.ts`)
- [x] `FR-6` — Scripted MCP + CLI scenario agreeing end to end (test: `test/integration/inspect-tile-scenario.test.ts`)
- [x] `AC-1` — Explicit cell: identity + pixels on both surfaces
- [x] `AC-2` — Auto cell: terrain + mask + pixels on both surfaces
- [x] `AC-3` — Sub-cell rect narrows the read; full cell by default
- [x] `AC-4` — OOB / non-tilemap / unknown-layer / PNG-addressing structured errors
- [x] `AC-5` — `pnpm verify` green; byte-identity audit clean; tool count 17
- [x] `AC-6` — Task-scenario proof executed on both surfaces

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit + integration | `pnpm verify` | pass (152 files / 1412 tests) | `conductor/archive/20261212-tilemap-inspection/verification/integration.md`, `verification/phase-R1.md` |
| lint | `pnpm verify` | pass (1 pre-existing warning in untouched file) | same |
| build | `pnpm verify` | pass | same |

## Review

- **Verdict:** `PASS WITH FINDINGS`
- **Rounds:** 1
- **Fixed:** 3 findings (1 Medium: MCP tile path duplicated the CLI and had drifted on edge inputs — now routes through the CLI with parity edge-case tests; 2 Low: empty-grid message dimensions, empty `sub_rect` component rejection)
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- Phase 1 touched `test/mcp/inspect-pixels.test.ts` and `test/mcp/reachability.test.ts` beyond plan touches — declared in `verification/phase-1.md`; required by the exhaustive reachability mapping and the existing MCP test home. No behavior risk.
- Review Round 1 deleted the MCP in-process tile implementation (`src/mcp/**`, beyond Phase 2 touches) so MCP tile queries share the one CLI implementation; covered by the scenario parity tests including edge inputs.
- Empty-cell identity is pinned as `index: -1` with `source: null` (auto adds `terrain: null, mask: null`) so clients can distinguish "empty" from "missing" without fabricated identity.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migrations, feature flags, or data changes; reverting the merge restores the pre-track inspection surface exactly.
