## Summary

Adds additive recipe v1.5 tilemaps: an explicit `tiles` grid or an auto form (`terrain` + neighbor-mask `auto` table) whose tileset parts are baked once as a static bottom `tilemap` layer under every drawn layer, identical in every frame and across PNG/sheet/GIF/APNG/HTML. Auto resolution is the new pure `resolveAutoTiles` (`src/core/tilemap.ts`); an unmatched mask is always an `E_BAD_PARAM` from that single site, enforced at normalize and compile — never a silent fallback. Tile-size mismatch is strict rendered-bounds equality at compile. Fully additive and version-gated: pre-1.5 recipes are untouched byte-for-byte, and no CLI verb, MCP tool, schema, error code, or dependency was added (roadmap RM-9).

## Track

- **ID:** `20261211-tilemap-authoring`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261211-tilemap-authoring/spec.md`](conductor/archive/20261211-tilemap-authoring/spec.md)
- **Plan:** [`conductor/archive/20261211-tilemap-authoring/plan.md`](conductor/archive/20261211-tilemap-authoring/plan.md)
- **Review:** [`conductor/archive/20261211-tilemap-authoring/review.md`](conductor/archive/20261211-tilemap-authoring/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Schema + normalize | v1.5 `tilemap` block (explicit XOR auto), version gate, canonical serialization | verified | `01553c3` | Mask encoding + strict compile-time tile-bounds choice recorded in evidence |
| 2: Explicit rendering | Bake tiles as bottom layer; frames/exports/HTML paths | verified | `7697aeb` | Auto form interim error at the one resolver site, replaced in Phase 3 |
| 3: Auto resolver + audits | `resolveAutoTiles`, normalize-time unmatched rejection, CLI/MCP acceptance, additive audit, tech-stack note | verified | `d7a5b5f` | Primary fixed the Phase 1 fixture masks (128 via SE, 1 via NW) for the new rejection |

## Requirements

- [x] `FR-1` — v1.5 `tilemap` block: uniform tile size, tileset refs to existing parts, explicit XOR auto form
- [x] `FR-2` — auto-tiling via 8-neighborhood same-terrain mask table (NW=1…SE=128, OOB absent); unmatched mask = error, single site
- [x] `FR-3` — bottom-layer bake beneath drawn layers on the binary-alpha canvas, frames included
- [x] `FR-4` — <1.5 with tilemap rejected; out-of-range/dimension/duplicate/empty inputs are normalize errors
- [x] `FR-5` — CLI/MCP passthrough unchanged, no new verbs/schemas
- [x] `FR-6` — determinism: same recipe → byte-identical renders on every path
- [x] `NFR-1` — pre-1.5 byte-identity; goldens and `test/art/scores.json` untouched vs base
- [x] `NFR-2` — deterministic pure resolver, no network/credentialed paths executed
- [x] `AC-1`…`AC-6` — covered per `review.md` acceptance table

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| per-phase | `pnpm verify` | pass at each phase (benchmark wall-clock flakes under machine load proven environmental; isolated reruns pass) | `verification/phase-1.md`, `phase-2.md`, `phase-3.md` |
| integrated | `pnpm verify` | pass — 135 files / 1256 tests | `verification/integrated.md` |
| post-review | `pnpm verify` | pass — 137 files / 1273 tests | `review.md` |
| additive audit | `git diff db46657…HEAD -- test/art/scores.json test/goldens` | empty | `verification/phase-3.md` |

No credentialed/networked script path (rubric/calibrate live runs) was executed at any point; they remain human-run outside `pnpm verify`.

## Review

- **Verdict:** `approve_with_nits`
- **Rounds:** 1
- **Fixed:** 2 minors in `74375bb` — tilemap normalize tests moved into the verify gate (`test/unit/recipe-tilemap.test.ts`); critique fix ops now target the first drawn recipe layer instead of the synthetic `tilemap` layer, with regression test
- **Accepted/deferred:** none

## Deviations and risks

- Tile-part size mismatch follows the repo part-size idiom: strict rendered-bounds equality at compile (`E_BAD_PARAM`), no clipping/padding. Recorded in Phase 1 evidence per spec Assumptions.
- `src/critique/index.ts` one-line fix sits outside the plan's `src/core/**` touches; it corrects an interaction the new synthetic bottom layer introduced (fix ops targeted a non-recipe layer) and matches the CLI's existing `recipe.layers[0]` idiom.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

Additive schema only: reverting removes the v1.5 gate, bake, and resolver; pre-1.5 recipes are unaffected either way. Recipes authored with a `tilemap` block would then fail the <1.5 gate on older builds, as intended.
