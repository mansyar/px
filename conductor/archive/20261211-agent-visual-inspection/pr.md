## Summary

Adds exact pixel-level visual inspection for agents: four new additive CLI verbs and MCP tools (`inspect-pixels`/`px_inspect_pixels`, `histogram`/`px_histogram`, `crop`/`px_crop`, `render-diff`/`px_render_diff`) over a pure core module (`src/core/inspect/`). Agents can now read raw RGBA pixels and palette slots in any canvas region, count exact colors, crop an exact region PNG, and diff a rendered frame against a PNG — deterministically, JSON-first, in canvas-pixel coordinates (origin top-left). Existing verbs, goldens, and scores are untouched.

## Track

- **ID:** `20261211-agent-visual-inspection`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261211-agent-visual-inspection/spec.md`](conductor/archive/20261211-agent-visual-inspection/spec.md)
- **Plan:** [`conductor/archive/20261211-agent-visual-inspection/plan.md`](conductor/archive/20261211-agent-visual-inspection/plan.md)
- **Review:** [`conductor/archive/20261211-agent-visual-inspection/review.md`](conductor/archive/20261211-agent-visual-inspection/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Inspection core | Exact region inspect + histogram core, CLI verbs, MCP tools | verified | `62e39f7` | Out-of-bounds policy recorded as ERROR (`E_BAD_PARAM`, never clamped) in Phase 1 evidence before Phase 2 built on it; MCP is a thin adapter over the CLI, so minimal authorized `src/cli/**` wiring landed with the MCP tools |
| 2: Crop and render-diff | Exact region crop PNG; frame-vs-PNG diff counts and bounds | verified | `e5c43c9` | `encodePng` reused directly; no new render module needed |
| 3: Scenario proof and audits | CLI/MCP parity matrix, MCP-only wrong-tile scenario, additive/world-doc audits | verified | `85ad104` | Scenario drives only the four new tools (full-canvas `px_crop` produces the before image) |

Review fix round: `0decc0e` — transparent-bucket coalescing in the histogram,
bucket-sort alpha tiebreak, scenario/spec/doc wording fixes, error-hint and
help-flag corrections (see `review.md`).

## Requirements

- [x] `FR-1` — Inspect a canvas-pixel rectangle: per-pixel indices/colors, coordinates, counts as structured JSON (test: `test/unit/inspect-pixels.test.ts`, `test/integration/inspect-pixels.test.ts`)
- [x] `FR-2` — Crop: exact 1:1 region slice written as PNG via the existing encoder (test: `test/unit/crop.test.ts`, `test/integration/crop-diff.test.ts`)
- [x] `FR-3` — Render diff: mismatched count + tight bounds; empty diff for identical inputs; size mismatch is an error (test: `test/unit/crop.test.ts`, `test/integration/crop-diff.test.ts`)
- [x] `FR-4` — Color histogram: per-color counts (full RGBA; alpha-0 coalesced) (test: `test/unit/inspect-pixels.test.ts`, `test/integration/inspect-pixels.test.ts`)
- [x] `FR-5` — Inputs accept recipe frames and PNG files; canvas-pixel coordinates, origin top-left (test: `test/integration/inspect-pixels.test.ts`, `test/mcp/inspect-pixels.test.ts`, `test/mcp/crop-diff.test.ts`)
- [x] `FR-6` — Scripted task-scenario proof using only the new tools (test: `test/integration/inspect-scenario.test.ts`)
- [x] `NFR-1` — Deterministic outputs; goldens and scores untouched
- [x] `NFR-2` — Additive only; no networked/credentialed script execution inside `pnpm verify`
- [x] `NFR-3` — Stable documented JSON schemas; MCP/CLI byte parity
- [x] `AC-1` — Inspect returns exact pixel data for a known fixture rectangle
- [x] `AC-2` — Crop equals the corresponding slice of the full render
- [x] `AC-3` — Diff reports exactly the known changed pixels; empty diff for identical inputs
- [x] `AC-4` — Histogram matches an independent count on a fixture render
- [x] `AC-5` — Task-scenario proof completes using only the new tools
- [x] `AC-6` — `pnpm verify` green; `test/art/scores.json` and existing goldens unchanged

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit + integration + lint + build | `pnpm verify` | pass — 144 files / 1321 tests | `conductor/archive/20261211-agent-visual-inspection/verification/integrated.md` |
| coverage | `pnpm vitest run --coverage` | pass — `src/core/inspect` 91.75% statements / 81.94% branches / 100% functions (gate 80%) | `conductor/archive/20261211-agent-visual-inspection/verification/integrated.md` |
| goldens/scores | `git diff 44021db..HEAD -- test/art/scores.json test/goldens` | empty (byte-unchanged) | phase evidence + review |

## Review

- **Verdict:** `PASS`
- **Rounds:** 2
- **Fixed:** 7 findings (3 medium, 4 low) in `0decc0e`
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- **New verb names carry extra words** (`inspect-pixels`, `render-diff`): `inspect` (ASCII + legend) and `diff` (recipe-vs-PNG counts) already exist with different semantics, and the track is additive only — the new operations could not reuse those names. Spec FR wording was aligned to the implemented semantics during review (exact 1:1 slice; count + tight bounds).
- **Minimal `src/cli/**` wiring recorded in Phases 1–2**: the MCP adapter is a thin argv mapping over `runCli`, so the new tools required dispatch/flag registration in the CLI in the same phases; authorized deviations, behavior of existing verbs unchanged.
- **Enumeration test updates** (tool count 12 → 16, help lists, reachability rows) and two help-finder predicate fixes (`startsWith('px render ')` — `render-diff` sorts before `render`).
- Risk: none identified for existing behavior — goldens and scores byte-identical, full suite green, reviewer independently re-ran verify/coverage in round 1.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

Fully additive: reverting removes the four verbs/tools and `src/core/inspect/`; no recipe schema, golden, score, or dependency rollback is involved.
