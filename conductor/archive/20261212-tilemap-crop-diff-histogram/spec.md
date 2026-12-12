# Tilemap-Aware Crop, Diff, and Histogram — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Extend tile addressing — shipped for `px_inspect_pixels` in track
`20261212-tilemap-inspection` — to the three remaining region verbs agents use
daily: `px_crop`, `px_histogram`, and `px_render_diff`. Each gains the same
optional addressing (tilemap layer + `tile_col`/`tile_row`, optional sub-cell
rect) on MCP and CLI, so an agent can crop, count, or diff one tile cell by
coordinates instead of hand-computing pixel rects or eyeballing whole frames.
No new verbs; no render-semantics change.

## Problem / Motivation

Agents working with tilemap recipes (RM-9, shipped) can now read one cell's
identity and pixels programmatically, but every follow-up check still drops
back to full-frame work: cropping a cell requires pixel math from tile size,
histogramming one cell means extracting a rect first, and diffing one changed
tile means reading a whole-frame mismatch bbox. The agent-ergonomics arc
(AVI, discovery verbs, tilemap inspection) is inconsistent: the newest verb
surface is tile-aware, the older region verbs are not.

## Goals & Success Metrics

- **Goal:** `px_crop`, `px_histogram`, and `px_render_diff` accept the same
  tile addressing as `px_inspect_pixels` on MCP + CLI, with structured errors
  and scoped existing payloads.
- **Metric:** `pnpm verify` green; scripted task-scenario proof (MCP + CLI)
  over a tilemap recipe exercising per-cell crop/diff/histogram and error
  cases; goldens and `test/art/scores.json` byte-identical.

## Scope

### In Scope

- Optional tile addressing on `px_crop` (cell PNG out), `px_histogram`
  (histogram over the cell scope), and `px_render_diff` (region-restricted
  diff scoped to the cell) — MCP + CLI mirrors.
- Addressing semantics identical to `px_inspect_pixels`: sole-tilemap default,
  layer disambiguation, optional sub-cell rect, structured `E_*` errors
  (never clamped) for out-of-grid cells, non-tilemap/unknown layers,
  PNG-addressed tiles, and partial or out-of-cell sub-rects.
- Tests, additive/determinism audits, and a task-scenario proof.

### Out of Scope

- New MCP verbs (tool count stays 17) or changes to non-tile payloads.
- Per-cell diff-summary mode (grid-wide breakdown) — region-restricted only.
- Tile-aware `px_frame`/`px_inspect` changes, GUI/editor (RM-11), translucent
  alpha (RM-10), rubric/catalog changes, any render-semantics change.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | `px_crop` accepts optional tile addressing (layer + col/row, optional sub-cell rect) on recipe frames and writes exactly that cell scope as PNG; tile addressing on PNG input is a structured error; tile addressing is mutually exclusive with the pixel `region` rect. | must |
| FR-2 | `px_histogram` accepts the same addressing and returns its existing payload computed over the cell scope only (full cell or sub-rect). | must |
| FR-3 | `px_render_diff` accepts the same addressing and region-restricts the comparison to the cell scope: mismatch count and bounding box are computed within the scope only, in the existing payload shape. | must |
| FR-4 | Addressing semantics match `px_inspect_pixels` exactly: sole-tilemap default, explicit layer disambiguation for multi-tilemap recipes, sub-cell rect rules, and structured `E_*` errors for out-of-grid cells, non-tilemap layers, unknown layers, PNG inputs, and partial/OOB sub-rects — never clamped, never fabricated. CLI mirrors expose the same addressing. | must |
| FR-5 | Additive only: no new MCP verbs; non-tile-addressed payloads unchanged; existing goldens and `test/art/scores.json` byte-identical. | must |
| FR-6 | A scripted task-scenario proof drives a tilemap recipe through MCP + CLI: per-cell crop, histogram, and region-restricted diff succeed, and PNG/OOB addressing errors are structured, with evidence recorded. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Deterministic, JSON-first output; identical inputs produce identical payloads (scoped shapes stable). |
| NFR-2 | No rendering-semantics change: reuse the shipped RM-9 resolver and existing render/inspect paths; scope resolution is additive. |
| NFR-3 | Offline operation only; no new dependencies; secret-free. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | `px_crop` with tile addressing (MCP + CLI) produces the expected cell PNG for explicit and auto tiles, full-cell and sub-rect; PNG tile addressing errors. | FR-1 |
| AC-2 | `px_histogram` with tile addressing returns counts over the cell scope matching direct pixel reads, in the existing payload shape. | FR-2 |
| AC-3 | `px_render_diff` with tile addressing reports mismatch count/bbox scoped to the cell, matching an unaddressed diff restricted to the same rect. | FR-3 |
| AC-4 | Sole-tilemap default, multi-tilemap layer disambiguation, and every structured-error case behave identically across the three verbs and both surfaces. | FR-4 |
| AC-5 | Tool count unchanged (17); non-tile payloads byte-stable; goldens and `scores.json` diff empty. | FR-5 |
| AC-6 | Task-scenario proof evidence (MCP + CLI transcript) recorded in verification; `pnpm verify` green. | FR-6 |

## Edge Cases

- Fully transparent cell: histogram/crop remain valid (counts/PNG of transparent pixels).
- Sub-rect partially specified (only x/y or only w/h): structured error, mirroring inspection.
- Sub-rect extending beyond the cell: structured error, never clamped to the cell.
- Multi-tilemap recipe addressed without `layer`: same sole-tilemap-default rule as inspection (error when ambiguous).
- Diff scope where both images agree inside the cell but differ outside: zero mismatches reported for the scope.

## Dependencies

- **Tracks:** none (builds on merged `20261212-tilemap-inspection` and `20261211-agent-visual-inspection` semantics at base).
- **External:** none.

## Open Questions & Assumptions

- **Assumption:** Tile-addressed responses may echo the resolved scope rect as an additive field where clarity requires it; the exact echo (if any) is pinned in Phase 1 evidence before implementation. Existing payload shapes otherwise unchanged.
- **Assumption:** `px_render_diff` tile addressing scopes by the recipe's rendered cell rect in canvas coordinates; the compared PNG shares the canvas coordinate space (existing diff precondition).

## References

- `conductor/archive/20261212-tilemap-inspection/spec.md` (addressing semantics shipped)
- `conductor/archive/20261211-agent-visual-inspection/spec.md` (AVI verbs; tile-aware coords deferred there)
- `src/mcp/tools.ts` (`px_inspect_pixels` tile addressing; `px_crop`/`px_histogram`/`px_render_diff` current shapes)
