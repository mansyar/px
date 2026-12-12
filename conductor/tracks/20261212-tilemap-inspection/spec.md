# Tilemap-Aware Inspection — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Extend the Agent Visual Inspection pixel-inspection surface (`px_inspect_pixels` on MCP + its CLI mirror, shipped 2026-12-11) with optional **tile addressing**: queries addressed by tilemap layer + cell coordinates `(col, row)` (with optional sub-cell pixel rect) that return both the cell's resolved tile identity and its pixels. Tilemaps shipped 2026-12-11 (RM-9) and gained rubric coverage 2026-12-12, but inspection remained canvas-pixel-only — the AVI spec explicitly deferred tile-aware coordinates.

## Problem / Motivation

Agents authoring tilemaps must translate cell coordinates to canvas pixels by hand and eyeball screenshots to learn which tile, terrain, or auto-tile mask variant resolved at a cell. Wrong-cell mistakes and mask debugging are slow and error-prone under the call budget. If unsolved, tilemap authoring stays screenshot-driven despite every other authoring surface being structured and queryable.

## Goals & Success Metrics

- **Goal:** One structured query answers "what is at tile (col,row) of layer L, and what are its pixels?" for explicit and auto tiles, over MCP and CLI.
- **Metric:** `pnpm verify` green; scripted task proof (MCP + CLI) asserting identity + pixels for known explicit and auto cells; existing goldens/`scores.json` byte-identical.

## Scope

### In Scope

- Optional tile addressing on `px_inspect_pixels` + CLI mirror: layer reference + `(col, row)`, optional sub-cell pixel rect within the cell.
- Tile identity in the result: explicit tiles → source part/tile index; auto tiles → terrain + resolved neighbor-mask variant.
- Cell pixels in the existing JSON-first envelope; pixel addressing on PNG files unchanged.
- Structured errors for out-of-bounds cells, layers without a tilemap, unknown layers, and tile addressing against PNG inputs.

### Out of Scope

- New MCP verbs (tool count stays 17), GUI/editor (RM-11 parked), translucent alpha (RM-10 trigger unmet), changes to tilemap rendering/resolution semantics, batch multi-cell queries beyond existing multi-region support.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | `px_inspect_pixels` (MCP) and CLI mirror accept optional tile addressing (layer + col/row, optional sub-cell rect) resolved against recipe tilemap layers, explicit and auto. | must |
| FR-2 | Tile-addressed results include resolved identity: explicit → source part/tile index; auto → terrain + neighbor-mask variant; plus the cell's pixels in the JSON-first envelope. | must |
| FR-3 | Inputs: recipe renders (frame/layer-addressed) and PNG files; tile addressing requires a recipe tilemap layer (PNG tile addressing is a structured error). Pixel addressing behavior unchanged. | must |
| FR-4 | Out-of-bounds cells, non-tilemap layers, and unknown layers produce structured `E_*` errors naming valid bounds — never silent clamping or fabricated identity. | must |
| FR-5 | Additive only: no payload changes for non-tile queries; existing goldens and `test/art/scores.json` byte-identical; no new MCP verb. | must |
| FR-6 | Task proof: scripted scenario over MCP and CLI asserting identity + pixels for known explicit and auto cells. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Deterministic, JSON-first output; read-only (no file writes or recipe mutation). |
| NFR-2 | Offline; no new dependencies; `pnpm verify` stays network-free and green per phase. |
| NFR-3 | Tile resolution reuses the shipped RM-9 resolver semantics — inspection never re-implements or diverges from rendering. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Explicit-tile cell query returns source identity + pixel data matching the rendered cell (MCP + CLI). | FR-1, FR-2 |
| AC-2 | Auto-tile cell query returns terrain + resolved mask variant + pixels matching the rendered cell. | FR-1, FR-2 |
| AC-3 | Sub-cell rect returns exactly the requested pixels; full-cell default returns the whole cell. | FR-1 |
| AC-4 | OOB cell / non-tilemap layer / unknown layer / PNG tile addressing each return structured `E_*` errors with bounds. | FR-4 |
| AC-5 | `pnpm verify` green; goldens + `scores.json` byte-identical; tool count unchanged (17). | FR-5, NFR-2 |
| AC-6 | Task-scenario proof passes via MCP and CLI against a known tilemap recipe. | FR-6 |

## Edge Cases

- Sub-cell rect partially outside the cell → structured error (no clamping).
- Multi-tilemap recipes: layer reference disambiguates; ambiguous/missing layer → error.
- Empty tilemap layer (zero cells) → any cell query is out of bounds.
- Frame without a tilemap layer → structured error.
- PNG input with tile addressing → structured error (no tilemap semantics).

## Dependencies

- **Tracks:** none (extends shipped `20261211-agent-visual-inspection` and `20261211-tilemap-authoring`; both merged and complete).
- **External:** none.

## Open Questions & Assumptions

- **Assumption:** Tile addressing extends `px_inspect_pixels` rather than adding a verb (user decision) — executor pins exact parameter names/shapes in Phase 1 evidence against the shipped AVI envelope conventions.
- **Assumption:** Auto-tile identity reuses RM-9's resolver output structures; if the resolver does not expose mask/variant to inspection, Phase 1 records the minimal additive exposure needed and stays within FR-3/NFR-3.

## References

- `conductor/tracks/20261211-agent-visual-inspection/spec.md` (tile-aware coords deferred)
- `conductor/tracks/20261211-tilemap-authoring/spec.md` (RM-9 resolver semantics)
- `conductor/product.md` future-scope table (RM-9 shipped; RM-10/RM-11 triggers)
