# Agent Visual Inspection — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Add agent-facing visual inspection tools — pixel/region inspect, crop render,
render diff, and color histogram — exposed on both MCP and CLI, so agents can
measure rendered output precisely instead of re-rendering full sheets and
eyeballing screenshots.

## Problem / Motivation

The primary user of px is now an agent (RM-12 persona reframing). Agents
iterate on pixels they cannot precisely see or measure: to check a small
region they must render the whole sheet and visually scan it, and there is no
programmatic way to ask "what pixel is at (x,y)?", "what exactly changed
between these two renders?", or "how much of color C is in this rect?".

## Goals & Success Metrics

- **Goal:** Agents answer region questions in structured JSON in one tool
  call, and verify edits by diff rather than by eyeballing.
- **Metric:** Deterministic golden tests pass for each tool, and a scripted
  task-scenario proof (locate a wrong tile, diff an edit) completes using
  only the new tools; `pnpm verify` green with existing scores/goldens
  unchanged.

## Scope

### In Scope

- FR-1 pixel/region inspect, FR-2 crop render, FR-3 render diff, FR-4 color
  histogram — as MCP verbs and CLI verbs, JSON-first.
- Inputs: recipe-rendered output (frame/region-addressed) and PNG files.
- Canvas-pixel coordinate system, origin top-left.
- Scripted task-scenario proof recorded as verification evidence.

### Out of Scope

- Any GUI/editor surface (roadmap RM-11 skipped by user direction,
  2026-12-11).
- Tile-aware coordinates (canvas pixels only this track).
- Translucent alpha (RM-10 remains deferred).
- Any change to existing MCP/CLI verb behavior, existing goldens, or
  `test/art/scores.json`.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Inspect a canvas-pixel rectangle: per-pixel indices/colors, coordinates, and counts as structured JSON | must |
| FR-2 | Crop: exact 1:1 region slice of the rendered canvas written as a PNG through the existing encoder | must |
| FR-3 | Render diff: mismatched-pixel count and tight bounding box of differing pixels between a rendered frame and a PNG; identical inputs yield an empty diff (mismatched 0, bounds null); mismatched sizes are an error | must |
| FR-4 | Color histogram: per-color counts (full RGBA; alpha-0 pixels coalesce into one transparent entry) for a region or a full render, structured JSON | must |
| FR-5 | Inputs accept recipe-rendered output (frame/region-addressed) and PNG files; coordinates are canvas pixels, origin top-left | must |
| FR-6 | Scripted task-scenario proof (find a wrong tile/pixel in a region; diff an edit) completed using only the new tools, recorded as verification evidence | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Deterministic, golden-testable outputs derived purely from renders; existing goldens and scores untouched |
| NFR-2 | Additive only: new MCP/CLI verbs, no behavior change to existing verbs; no networked/credentialed script execution inside `pnpm verify` |
| NFR-3 | Stable, documented JSON schemas for all four tools |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Inspect returns exact pixel data for a known fixture rectangle | FR-1 |
| AC-2 | Crop render equals the corresponding slice of the full render | FR-2, FR-5 |
| AC-3 | Diff reports exactly the known changed pixels for a known edit, and an empty diff for identical inputs | FR-3 |
| AC-4 | Histogram matches an independent count on a fixture render | FR-4 |
| AC-5 | Task-scenario proof completes using only the new tools | FR-6 |
| AC-6 | `pnpm verify` green; `test/art/scores.json` and existing goldens unchanged | NFR-1, NFR-2 |

## Edge Cases

- Out-of-bounds rectangles: clamp or error — the executor records the choice
  in Phase 1 evidence before Phase 2 builds on it.
- Empty diff (identical inputs) is a valid result, not an error.
- Single-pixel regions; animated inputs addressed by frame.
- Diff inputs with mismatched dimensions are an error, never a partial diff.

## Dependencies

- **Tracks:** none (RM-9 tilemap authoring has shipped)
- **External:** none

## Open Questions & Assumptions

- **Assumption:** RM-11 (interactive editor spike) is superseded by the
  user's 2026-12-11 direction to skip the GUI for now; this track does not
  promote RM-11 and instead targets agent ergonomics directly.
- **Assumption:** Canvas-pixel coordinates are sufficient; tile-aware
  coordinates can layer on later without breaking JSON schemas.

## References

- Roadmap RM-11 (skipped by user direction); `conductor/product.md` (RM-12
  agent-primary persona); archived track `20261211-tilemap-authoring`.
