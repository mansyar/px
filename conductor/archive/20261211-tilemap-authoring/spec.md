# Tilemap Authoring and Auto-Tiling — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Add tilemap authoring to px as a recipe-native block: a grid of cells referencing a
tileset built from existing parts/frames, with declarative neighbor-mask auto-tiling
rules. Tilemaps bake into the indexed canvas through the existing render pipeline
(PNG, sprite-sheet packing, GIF/APNG, HTML preview). The block is gated by an
additive recipe version 1.5, mirroring the 1.3 → 1.4 `frames` precedent. Roadmap
item RM-9; this track is its promotion (the `product.md` future-scope trigger — a
concrete multi-tile/world asset need — is satisfied by the user's promotion decision).

## Problem / Motivation

Today px authors single sprites and frame sequences. World/level-scale assets must be
assembled by hand from many sprite recipes or external tools, losing px's determinism,
style-snapshot portability, and agent-first authoring. There is no structured way to
declare a tile grid, reuse part sprites as tiles, or derive edge/corner tiles from
neighbor rules — so multi-tile assets cannot benefit from the recipe, rubric, and
Godot-validation pipeline that shipped scope enjoys.

## Goals & Success Metrics

- **Goal:** A v1.5 recipe can declare a tilemap (explicit cells or auto-tiled terrain)
  that renders deterministically through all existing output paths with no new verbs.
- **Metric:** `pnpm verify` green including new unit/golden tests; all pre-existing
  goldens, scores, and fixtures byte-identical; CLI and MCP render a tilemap fixture
  unchanged.

## Scope

### In Scope

- Recipe v1.5 `tilemap` block: tileset (ordered tile refs to existing parts), uniform
  tile size declared in the block, grid width/height.
- Explicit mode: per-cell tile indices.
- Auto mode: per-cell terrain/source ids plus a declarative neighbor-mask → tile
  table; deterministic resolution.
- Normalize validation for both modes and the version gate.
- Rendering: tilemap baked as the bottom layer beneath drawn layers, through existing
  PNG/sheet/GIF/APNG/HTML paths; tilemap is recipe-level static in v1 (frames animate
  drawn layers above it).
- CLI + MCP acceptance via existing render paths (recipe passthrough).

### Out of Scope

- External tileset PNG import/slicing.
- Per-frame tilemaps, animated tiles, non-uniform tile sizes.
- Engine-specific tilemap exports (e.g. Godot TileSet resources).
- Interactive GUI/editor for tilemaps (RM-11).
- Translucent alpha (RM-10); tilemaps stay on the binary-alpha indexed canvas.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Recipe v1.5 declares a `tilemap` block with tileset refs to existing parts, uniform tile size, grid dims, and per-cell tile indices (explicit mode). Out-of-range refs and dimension mismatches are normalize errors. | must |
| FR-2 | Auto mode: per-cell terrain/source ids plus a declarative neighbor-mask → tile table in the recipe. Resolution is a pure deterministic function of grid + rules; an unmatched mask is an error, never a silent fallback. | must |
| FR-3 | Tilemap composites as the bottom layer beneath drawn layers and renders through identical output paths as non-tilemap recipes (PNG, sheet packing, GIF/APNG, HTML preview). Tilemap is recipe-level static in v1. | must |
| FR-4 | Version gating: the tilemap block requires recipe version 1.5; pre-1.5 recipes render byte-identically; a tilemap block in <1.5 is rejected at normalize. | must |
| FR-5 | Works through existing CLI render and MCP render paths with no new verbs and no MCP schema change beyond recipe passthrough. | must |
| FR-6 | Tilemap renders are byte-deterministic under the existing harness; binary-alpha indexed canvas only. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Additive compatibility: no existing recipe, golden, score, or test fixture changes behavior; new tests/fixtures only. |
| NFR-2 | Errors are deterministic normalize/lint failures with actionable messages (repo idiom). |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | A v1.5 tilemap recipe renders an explicit grid to expected indexed pixels (unit + golden). | FR-1, FR-3 |
| AC-2 | Auto-tiled fixture resolves neighbor masks per the rule table; an unmatched mask errors. | FR-2 |
| AC-3 | Tilemap + layers + frames fixture renders through sheet and GIF paths deterministically. | FR-3, FR-6 |
| AC-4 | Pre-1.5 fixtures render byte-identically; a tilemap block in a 1.4 recipe is rejected. | FR-4 |
| AC-5 | CLI and MCP render accept a tilemap recipe unchanged (no new verbs/schemas). | FR-5 |
| AC-6 | `pnpm verify` green; existing goldens and `test/art/scores.json` untouched. | FR-6, NFR-1 |

## Edge Cases

- Empty grid (0 width/height), cell count ≠ width×height, tile index ≥ tileset length.
- Rule table with duplicate masks; mask referencing a tile index out of range.
- Auto-mode grid edges/corners (out-of-bounds neighbors are "absent" deterministically).
- Tile parts whose rendered size differs from declared tile size.
- Tilemap combined with `frames` (static tilemap under animated layers) and with
  onion-skin/timeline metadata (must not perturb existing metadata shapes).

## Dependencies

- **Tracks:** none (`depends_on: []`).
- **External:** none.

## Open Questions & Assumptions

- **Assumption:** Uniform tile size declared in the block; every tileset part renders
  at cell size through the existing part pipeline (mismatch behavior — error vs.
  normalize — follows the repo's existing part-size idiom; executor records the choice
  in Phase 1 evidence).
- **Assumption:** Tilemap occupies the bottom z-order beneath drawn layers in v1.
- **Assumption:** One tilemap per recipe, one mode (explicit XOR auto) per tilemap in v1.
- **Assumption:** Neighbor mask is the 8-neighborhood of same-terrain presence
  (blob-style); the exact mask encoding is an executor decision recorded in Phase 1
  evidence, kept deterministic and data-driven.

## References

- Roadmap RM-9 (`conductor/roadmap.md`), future-scope row in `conductor/product.md`.
- Recipe v1.4 `frames` precedent: `20261119-animation-foundations` (archived track).
