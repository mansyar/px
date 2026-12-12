## Summary

Adds recipe-scoped declaration discovery for agents: a new pure core module (`src/core/inspect/catalog.ts`) plus the `px_catalog` MCP tool and its `catalog` CLI mirror (tool count 16 → 17). Agents can enumerate a recipe's parts (declared material/gloss/z/facing), palette materials (family names plus ramp-role availability), and tileset members (with tile size/dimensions) — name-sorted, with an optional name-substring filter — without reading source or rendering. Existing verbs/payloads, goldens, and `test/art/scores.json` are byte-unchanged.

## Track

- **ID:** `20261212-agent-discovery-verbs`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261212-agent-discovery-verbs/spec.md`](conductor/archive/20261212-agent-discovery-verbs/spec.md)
- **Plan:** [`conductor/archive/20261212-agent-discovery-verbs/plan.md`](conductor/archive/20261212-agent-discovery-verbs/plan.md)
- **Review:** [`conductor/archive/20261212-agent-discovery-verbs/review.md`](conductor/archive/20261212-agent-discovery-verbs/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Catalog Core + MCP Verb | `px_catalog` enumerates parts/materials/tilesets with pinned semantics | verified | `d2fa5ac` | Minimal CLI wiring landed here (recorded deviation: MCP tools are thin CLI adapters, same shape as AVI Phase 1); tilesets pinned per-member with `tilemap: 0` (`Recipe.tilemap` is singular) |
| 2: CLI Mirror + Proofs | CLI parity proven, additive/determinism audits, discover-only task proof | verified | `fcd84ec` | No `src/cli` change needed — Phase 1 verb already at parity; proof-only |
| R1: Review Fixes | Resolve findings F1–F4 | verified | `d7ca538` | Tie-break + empty-kind tests, facing copy, uniform sort |

## Requirements

- [x] `FR-1` — One catalog verb reachable from both MCP and CLI (test: `test/mcp/catalog.test.ts`, `test/mcp/catalog-parity.test.ts`)
- [x] `FR-2` — CLI mirror payloads equal MCP payloads (test: `test/mcp/catalog-parity.test.ts`)
- [x] `FR-3` — Recipe-scoped kinds with pinned per-kind fields; complements `px_inspect` (test: `test/unit/catalog.test.ts`)
- [x] `FR-4` — Optional name-substring filter; absent = full list (test: unit + MCP catalog tests)
- [x] `FR-5` — Structured `E_*` errors for unknown kind / missing / unreadable recipe (test: unit + MCP catalog tests)
- [x] `FR-6` — Additive only; goldens and scores byte-unchanged (audit in `verification/phase-2.md`, `verification/integrated.md`)
- [x] `AC-6` — Discover-only task proof via `px_catalog` + existing verbs (test: `test/integration/catalog-scenario.test.ts`)

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm verify` | pass — 148 files / 1365 tests, build clean | `conductor/archive/20261212-agent-discovery-verbs/verification/integrated.md` |
| lint | `pnpm biome check .` (via verify) | pass (1 pre-existing warning, untouched) | `verification/review-fix-r1.md` |
| coverage | full-suite coverage run | pass — `src/core/inspect/` 91.8% lines, `catalog.ts` 97.05% lines | `verification/phase-1.md` |

## Review

- **Verdict:** `PASS` (round 1: PASS WITH FINDINGS, all resolved in R1)
- **Rounds:** 1
- **Fixed:** 4 findings (F1–F4)
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- Minimal `catalog` CLI verb wired in Phase 1 outside plan Touches — required because MCP tools are thin CLI adapters over the CLI (`callTool` runs the CLI in-process); same deviation shape as the AVI track. Risk: none observed; Phase 2 proved parity.
- Tilesets pinned as one entry per tileset member (`tilemap: 0` + index + name) instead of per-tilemap: the engine holds a single optional tilemap with no name field, so per-member entries are the only shape satisfying AC-1.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migration, feature-flag, or data rollback needed: the verb is additive and read-only; reverting removes the tool (count 17 → 16) and its tests.
