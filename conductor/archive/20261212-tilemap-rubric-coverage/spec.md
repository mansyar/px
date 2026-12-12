# Tilemap Rubric Coverage — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

RM-9 shipped v1.5 tilemaps (explicit tiles + auto-terrain neighbor-mask) with
full engine test coverage, but the rubric quality gate — the scorer agents rely
on for art quality (`scripts/rubric.mjs` over the seven authored assets in
`test/art/`) — cannot see tilemaps at all: no tilemap art assets exist and the
scorer's asset list is closed. This track adds two standalone tilemap assets
(one explicit, one auto-terrain) built from existing parts, extends the gate
from seven to nine assets with per-asset sha256 goldens, and wires rubric
acceptance offline — without fabricating scores or touching the engine.

## Problem / Motivation

Tilemap regressions (seam defects, wrong terrain edges, flat explicit maps)
are invisible to the only quality instrument the project trusts. Agents
authoring tilemaps get deterministic renders but zero scored feedback; the
achieved gate mean (3.82) describes a world without tilemaps. If this is not
solved, the newest shipped surface remains the only one with no quality-gate
coverage, and tilemap quality can silently rot while every other surface is
scored.

## Goals & Success Metrics

- **Goal:** Both shipped tilemap modes (explicit tiles, auto-terrain) enter
  the rubric gate as scored-asset candidates.
- **Metric:** `pnpm verify` green with both new assets golden-checked;
  `scripts/rubric.mjs --dry-run` accepts both new assets; the existing seven
  assets and `test/art/scores.json` remain byte-identical.

## Scope

### In Scope

- Two new standalone assets under `test/art/`: one explicit-tiles recipe, one
  auto-terrain (`terrain` + `auto` neighbor-mask) recipe, each with drawn
  layers composited above the tilemap bottom layer and the full existing
  asset conventions (`.px.json`, `.design.md`, `.calls.json`, `.sha256`).
- Tilesets assembled only from existing parts/materials (RM-9 reuse
  constraint).
- Rubric gate extended from seven to nine assets: `scripts/rubric.mjs` asset
  list updated and every test asserting the seven-asset count updated
  consistently.
- Per-asset sha256 goldens re-render-compared by `pnpm verify`.
- One dated note in `conductor/tech-stack.md` recording tilemap rubric
  coverage.

### Out of Scope

- Live or credentialed rubric scoring runs (human-run outside `pnpm verify`
  per the no-network rule); no score entries are fabricated by this track.
- Any `src/` engine, renderer, or recipe-schema change.
- RM-10 translucent alpha and RM-11 interactive editor/GUI (roadmap triggers
  unmet; both remain parked in Later).
- Changes to the existing seven assets, their goldens, or
  `test/art/scores.json`.
- New CLI or MCP verbs.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Two new standalone tilemap assets exist under `test/art/`, one exercising explicit `tiles`, one exercising `terrain`+`auto` neighbor-mask resolution, each complete per existing asset conventions and built only from existing parts/materials. | must |
| FR-2 | The rubric gate accepts nine assets: `scripts/rubric.mjs` lists both new assets, and every test asserting the seven-asset count is updated consistently. | must |
| FR-3 | Each new asset commits a `.sha256` golden that `pnpm verify` re-renders and hash-compares, with identical hashes on Windows and Linux. | must |
| FR-4 | No fabricated scores: `test/art/scores.json` remains byte-identical; new-asset score entries are created only by a future human-run scoring pass. | must |
| FR-5 | The existing seven assets (recipes, goldens, design/calls notes) remain byte-identical; no engine/renderer/schema behavior change of any kind. | must |
| FR-6 | `conductor/tech-stack.md` gains a dated note (2026-12-12) recording tilemap rubric coverage. | should |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No network or credentialed execution inside `pnpm verify`; live rubric runs remain human-run outside verify (existing no-network discipline). |
| NFR-2 | Deterministic renders: identical recipe bytes produce identical PNG hashes on Windows and Linux, per the existing golden discipline. |
| NFR-3 | Additive-only change surface: new assets, goldens, count assertions, rubric wiring, and one dated note; nothing else moves. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | `pnpm verify` is green, with asset tests discovering both new assets and matching their committed goldens. | FR-1, FR-3 |
| AC-2 | `node scripts/rubric.mjs --asset <each new asset> --dry-run` exits 0; unknown-asset rejection behavior is unchanged. | FR-2 |
| AC-3 | Diff audit shows `test/art/scores.json` and all seven existing assets byte-identical to base. | FR-4, FR-5 |
| AC-4 | Audit confirms one explicit-mode and one auto-mode asset, tilesets drawn only from existing parts/materials, and drawn layers present above the tilemap bottom layer. | FR-1 |
| AC-5 | A tilemap-rubric-coverage dated note is present in `conductor/tech-stack.md`. | FR-6 |
| AC-6 | `pnpm verify` passes with no rubric token or network in the environment (existing no-network discipline intact). | NFR-1 |

## Edge Cases

- The auto-terrain asset must exercise at least two terrains and edge/corner
  neighbor masks; visual defects hide at seams, so a single-terrain interior
  map is not sufficient coverage.
- The explicit asset must composite drawn layers above the tilemap bottom
  layer, proving the shipped stacking rather than a bare tile grid.
- Unmatched neighbor masks are engine errors (`E_BAD_PARAM`); assets must be
  valid by construction and render cleanly.
- Any missed seven-asset count assertion surfaces as a verify failure; the
  executor audits all references before declaring the phase done.

## Dependencies

- **Tracks:** none (RM-9 tilemaps `20261211-tilemap-authoring` and Agent
  Visual Inspection `20261211-agent-visual-inspection` are already merged on
  `main`).
- **External:** none. Live rubric scoring is explicitly deferred to a future
  human-run pass and is not a dependency of this track.

## Open Questions & Assumptions

- **Assumption:** New asset names are chosen by the executor (short, descriptive)
  and recorded in each asset's `design.md`.
- **Assumption:** Extending the single gate set from seven to nine assets (not
  a separate tilemap score file) is the approved semantics; `scores.json`
  gains entries only when a human scoring run records them.
- **Assumption:** RM-10 (translucent alpha) and RM-11 (editor/GUI) remain
  parked because their `product.md` promotion triggers are unmet; the stale
  RM-12 roadmap row is hygiene outside this track's scope.

## References

- `conductor/product.md` — future-scope table (RM-10/RM-11 triggers) and the
  2026-12-10 realignment dated note.
- `conductor/tech-stack.md` — 2026-12-11 tilemap authoring dated note; the
  no-network rule for `scripts/rubric.mjs`.
- `scripts/rubric.mjs` — the seven-asset rubric scorer this track extends.
- `test/art/` — existing asset conventions (`assets.test.ts`,
  `assets-v2.test.ts`, `rubric.test.ts`, `scores.json`).
- Archived track `20261211-tilemap-authoring` — the shipped v1.5 tilemap
  surface this track brings under the gate.
