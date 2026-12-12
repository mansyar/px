## Summary

Extends the shipped `px_inspect_pixels` tile addressing to `px_crop`,
`px_histogram`, and `px_render_diff` (MCP `layer`/`tile_col`/`tile_row`/
`sub_rect`; CLI `--layer`/`--tile-col`/`--tile-row`/`--sub-rect`) on one shared
core path — no new verb, tool count stays 17, and non-tile payloads are
unchanged. Addressing semantics are identical to inspection (sole-tilemap
default, layer disambiguation, optional sub-cell rect); out-of-grid cells,
non-tilemap/unknown layers, PNG-addressed tiles, and partial/OOB sub-rects
are structured `E_*` errors, never clamped or fabricated. Goldens and
`test/art/scores.json` are byte-identical to base.

## Track

- **ID:** `20261212-tilemap-crop-diff-histogram`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261212-tilemap-crop-diff-histogram/spec.md`](conductor/archive/20261212-tilemap-crop-diff-histogram/spec.md)
- **Plan:** [`conductor/archive/20261212-tilemap-crop-diff-histogram/plan.md`](conductor/archive/20261212-tilemap-crop-diff-histogram/plan.md)
- **Review:** [`conductor/archive/20261212-tilemap-crop-diff-histogram/review.md`](conductor/archive/20261212-tilemap-crop-diff-histogram/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Core Tile Addressing (MCP) | Inventory first (reuse points, param shapes, error ordering pinned in `verification/phase-1.md` before code), then shared `resolveTileCellScope` + `diffSurfacesRegion` and MCP scoping for the three verbs | verified | `3dc1828` | Phase-1 MCP path temporarily bypassed the CLI (CLI untouched that phase); verify flakes were load-dependent in untouched smoke/benchmark files, green on primary re-runs |
| 2: CLI Mirror and Proofs | CLI tile branches + checks, delete the MCP special-case, audits, AC-6 scenario | verified | `e992cf6` | `px_render_diff` forwards a raw `region` argv flag so the CLI raises the exclusivity error (recorded deviation) |

Review fix loop `ccaf970` (F1 hint, F2 comment, F3 typed recipe resolution,
F4 inspect-path dedup); doc sync `2deb696` (CLI help, product.md, tech-stack
dated note).

## Requirements

- [x] `FR-1` — `px_histogram` accepts optional tile addressing and counts only the addressed cell (test: `test/integration/tile-verbs-cli.test.ts`)
- [x] `FR-2` — `px_crop` accepts optional tile addressing and writes only the addressed cell PNG (test: `test/integration/tile-verbs-cli.test.ts`)
- [x] `FR-3` — `px_render_diff` accepts optional tile addressing and restricts mismatch count/bounds to the addressed cell (test: `test/unit/inspect-pixels.test.ts`, `test/integration/tile-scenario.test.ts`)
- [x] `FR-4` — Addressing semantics identical to shipped `px_inspect_pixels`, shared resolver (test: `test/unit/inspect-tile.test.ts`)
- [x] `FR-5` — Additive only: tool count stays 17, non-tile payloads unchanged (test: `test/mcp/tile-addressed-verbs.test.ts`)
- [x] `FR-6` — Scripted task-scenario proof over one tilemap recipe (test: `test/integration/tile-scenario.test.ts`)
- [x] `NFR-1` — Deterministic, read-only (except crop `--out`), offline (test: `test/integration/tile-verbs-cli.test.ts`)
- [x] `NFR-2` — Reuse the inspect resolver/scope helpers; do not fork semantics (`src/core/inspect/tile.ts`, `pixels.ts`)
- [x] `NFR-3` — No new dependencies; goldens and `test/art/scores.json` byte-identical (empty diff vs `fd89516`)
- [x] `AC-1` — Tile-addressed histogram counts only the addressed cell
- [x] `AC-2` — Tile-addressed crop writes only the addressed cell
- [x] `AC-3` — Tile-scoped render-diff restricts count/bounds to the cell
- [x] `AC-4` — CLI and MCP scoping identical (envelopes deep-equal tested)
- [x] `AC-5` — Tool count 17; non-tile payloads byte-stable; protected files untouched
- [x] `AC-6` — End-to-end scenario over a tilemap recipe with structured-error cases

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit/integration | `pnpm verify` | pass | 155 files / 1454 tests at `ccaf970` and `2deb696` (typechecks, lint, build included; 1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts:50`) |
| phase guards | `phase_guard.py` | pass | P1 (post-squash note in evidence) and P2 `ok: true`, `can_squash: true` |
| protected files | `git diff fd89516..HEAD -- test/art package.json pnpm-lock.yaml` | pass (empty) | phase-1/phase-2 evidence |

## Review

- **Verdict:** `PASS WITH FINDINGS`
- **Rounds:** 1
- **Fixed:** 4 findings (F1 Medium hint + test; F2 comment; F3 dead throws via typed recipe resolution; F4 inspect CLI/MCP now call the shared helpers)
- **Accepted/deferred:** 1 residual (F4 histogram/crop tile-block duplication, optional extraction) recorded as follow-up issue #39

## Deviations and risks

- Scoped `px_render_diff` payload gains an additive `rect` echo (after `canvas`, only when tile-addressed) — pinned in Phase 1 inventory; unscoped payloads byte-stable.
- `px_crop` schema `required` loosens from `['region','out']` to `['out']` because tile addressing is the alternative scope; non-tile crop without `--region`/`--out` still fails `E_USAGE` (additive-param behavior consistent with `px_inspect_pixels`).
- PNG-refusal hint is verb-adapted ("read the PNG with region") so it never suggests tile flags on a PNG.
- `px_render_diff` emits a raw `region` argv flag when present alongside tile params so the CLI raises the pinned exclusivity `E_USAGE` instead of the param being silently dropped after the MCP special-case removal.
- Phase-1 verify failures were environmental timing flakes in untouched files; primary re-runs green before acceptance.

## Follow-ups

- #39 — Dedupe histogram/crop tile-source blocks (review F4 residual, Low)

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migration, feature-flag, or data rollback concerns: additive optional
params only; reverting restores the exact prior payloads byte-for-byte.
