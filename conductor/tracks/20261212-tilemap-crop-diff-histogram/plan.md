# Tilemap-Aware Crop, Diff, and Histogram — Implementation Plan

> **Branch:** `feat/20261212-tilemap-crop-diff-histogram`
> **Base:** `main` @ `fd89516df1b317a287f4ca217bed694c815c3d5c`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Core Tile Addressing (MCP)

- **Goal:** `px_crop`, `px_histogram`, and `px_render_diff` accept tile addressing on MCP with inspect-identical semantics and scoped payloads.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-5, AC-1, AC-2, AC-3, AC-4, AC-5
- **Touches:** `src/mcp/**`, `src/core/**`, `test/**`
- **Verification:** `pnpm verify`
- **Status:** complete

- [x] **P1.T1: Inventory and semantics pinning** — covers: FR-4
  - [x] **P1.T1.1: Pin reuse points** — confirm the shared addressing/resolver helpers from `20261212-tilemap-inspection`, the exact parameter shapes for the three verbs, multi-tilemap disambiguation, and whether a scope echo field is needed; record in `verification/phase-1.md` BEFORE implementation code.
  - [x] **P1.T1.2: Pin CLI flag names** — confirm the shipped inspect CLI flag spelling to mirror for the three verbs in Phase 2.
- [x] **P1.T2: Scoped core execution** — covers: FR-1, FR-2, FR-3
  - [x] **P1.T2.1: Resolve cell scope** — reuse inspect scope resolution (sole-tilemap default, layer check, sub-rect rules, structured errors) for the three verbs.
  - [x] **P1.T2.2: Scope the three verbs** — crop writes the cell PNG; histogram counts the scope; render-diff restricts comparison to the scope; existing payload shapes kept.
- [x] **P1.T3: MCP wiring and tests** — covers: FR-1, FR-2, FR-3, FR-4, FR-5
  - [x] **P1.T3.1: MCP schemas** — additive optional addressing params on the three tools; mutual exclusivity with pixel region enforced.
  - [x] **P1.T3.2: Tests** — explicit/auto cells, sub-rects, PNG-addressing errors, OOB/non-tilemap/unknown-layer errors, non-tile payload regressions.

## Phase 2: CLI Mirror and Proofs

- **Goal:** CLI parity for all three verbs plus additive/determinism audits and the end-to-end task proof.
- **Depends on:** Phase 1
- **Covers:** FR-4, FR-5, FR-6, AC-4, AC-5, AC-6
- **Touches:** `src/mcp/**`, `src/cli/**`, `test/**`
- **Verification:** `pnpm verify`
- **Status:** complete

- [x] **P2.T1: CLI mirror** — covers: FR-4
  - [x] **P2.T1.1: Flags** — mirror tile addressing flags on the three CLI verbs using the P1.T1.2 pinned spelling.
  - [x] **P2.T1.2: CLI tests** — addressed and error paths through the CLI surface.
- [x] **P2.T2: Additive and determinism audits** — covers: FR-5
  - [x] **P2.T2.1: Protected-file audit** — tool count stays 17; goldens and `test/art/scores.json` diff empty; non-tile payloads unchanged.
  - [x] **P2.T2.2: Determinism audit** — repeated addressed calls produce identical payloads/PNG bytes.
- [x] **P2.T3: Task-scenario proof** — covers: FR-6
  - [x] **P2.T3.1: Scenario** — scripted MCP + CLI run over a tilemap recipe: per-cell crop/histogram/region-restricted diff plus structured-error cases; transcript recorded as evidence.
