# Review: Tilemap-Aware Crop, Diff, and Histogram

- **Track:** `20261212-tilemap-crop-diff-histogram`
- **Type:** `feature`
- **Branch:** `feat/20261212-tilemap-crop-diff-histogram`
- **Range:** `fd89516..ccaf970` (code; doc-sync `2deb696` on top, verified green)
- **Date:** `2026-12-12`
- **Verdict:** `PASS WITH FINDINGS` — F1–F3 and F4 (inspect paths) fixed in `ccaf970`; F4's remaining histogram/crop tile-block duplication recorded as Low follow-up debt.

## Summary

Tile addressing shipped for `px_inspect_pixels` is extended to `px_crop`,
`px_histogram`, and `px_render_diff` on MCP and CLI with inspect-identical
semantics on one shared core path (`resolveTileCellScope`, extracted from
`inspectTileCell`; `diffSurfacesRegion`). No new MCP verb (tool count stays
17), non-tile payloads unchanged, goldens and `test/art/scores.json`
byte-identical to base. All FR/NFR/AC rows are covered by tests (reviewer's
distributed-matrix note on AC-4 accepted: semantics live in one place). No
Critical or High findings.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm verify` | pass | 155 files / 1454 tests at `ccaf970` (fix loop) and again at `2deb696` (doc sync) |
| lint | `pnpm verify` | pass | 1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts:50` |
| typecheck | `pnpm verify` | pass | both typechecks + build clean |
| protected files | `git diff fd89516..HEAD -- test/art package.json pnpm-lock.yaml` | pass (empty) | re-run by reviewer and primary |

Phase-1 subagent verify attempts failed only on load-dependent timing flakes
in untouched smoke/benchmark files; primary re-runs were green pre- and
post-squash (recorded in `verification/phase-1.md`).

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T2.2, P1.T3.1, P2.T1.1 | `test/integration/tile-verbs-cli.test.ts`, `test/mcp/tile-addressed-verbs.test.ts`, `test/integration/tile-scenario.test.ts` | covered |
| FR-2 | P1.T2.2, P1.T3.1, P2.T1.1 | same | covered |
| FR-3 | P1.T2.2, P1.T3.1, P2.T1.1 | same + `test/unit/inspect-pixels.test.ts` (`diffSurfacesRegion`) | covered |
| FR-4 | P1.T1, P1.T2.1, P1.T3.2, P2.T1 | `test/unit/inspect-tile.test.ts`, tile-verbs CLI/MCP/scenario suites | covered |
| FR-5 | P1.T3.1, P2.T2.1 | tool count 17 (`src/mcp/tools.ts`); empty `test/art` diff vs `fd89516` | covered |
| FR-6 | P2.T3.1 | `test/integration/tile-scenario.test.ts`, `verification/phase-2.md` transcript | covered |
| NFR-1 | P2.T2.2 | determinism assertions in `tile-verbs-cli.test.ts` + scenario | covered |
| NFR-2 | P1.T1.1, P1.T2.1 | `src/core/inspect/tile.ts`, `pixels.ts` (shared helpers) | covered |
| NFR-3 | P1.T3, P2.T2.1 | empty diffs vs base for goldens/scores/deps | covered |
| AC-1 | P1.T3.2, P2.T1.2 | `tile-verbs-cli.test.ts`, `tile-addressed-verbs.test.ts` | covered |
| AC-2 | P1.T3.2, P2.T1.2 | same | covered |
| AC-3 | P1.T3.2, P2.T1.2 | same + unit `diffSurfacesRegion` | covered |
| AC-4 | P1.T3.2, P2.T1.2, P2.T3.1 | shared-path matrix across unit/MCP/CLI/scenario suites | covered |
| AC-5 | P2.T2.1 | key-order assertions both transports; unscoped no-`rect`; empty `test/art` diff | covered |
| AC-6 | P2.T3.1 | `test/integration/tile-scenario.test.ts` + transcript in `verification/phase-2.md` | covered |

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- **F1 — Tile-mode `Missing --out` hint suggested `--region`, which tile mode rejects** — FIXED (`ccaf970`)
  - **File:** `src/cli/commands.ts` (runCrop tile branch)
  - **What:** The hint read "pass --out <crop.png> alongside --region x,y,w,h", but region+tile is already `E_USAGE` by then, so following the hint produced a second error.
  - **Fix:** Tile-branch hint now reads "pass --out <crop.png> with tile_col/tile_row; do not combine with --region."; `tile-verbs-cli.test.ts` asserts the hint mentions `tile_col` and does not suggest `--region x,y,w,h`. The non-tile branch hint is unchanged.
  - **Requirement:** FR-1

### Low

- **F2 — Stale reachability comment describes the deleted Phase-1 MCP special-case** — FIXED (`ccaf970`)
  - **File:** `test/mcp/reachability.test.ts`
  - **Fix:** Comment rewritten: flags ride argv via `tileFlags` and forward through the CLI path, so reachability covers MCP/CLI parity.

- **F3 — Unreachable `recipe === undefined` PNG-refusal throws in the three new tile branches** — FIXED (`ccaf970`)
  - **File:** `src/cli/commands.ts` (histogram/crop/render-diff tile branches)
  - **What:** Dead branches copied from inspect; after the reachable PNG refusal the resolver always returns a recipe. Render-diff's dead hint ("read the PNG with region") was meaningless for that verb.
  - **Fix:** `resolveRecipePixelSource` now returns `ResolvedRecipePixels` (non-optional `recipe`); histogram/crop tile branches call it directly after the PNG refusal, render-diff's dead throw deleted. Reachable PNG refusals unchanged.

- **F4 — Duplicated tile-shape/flag logic in inspect paths; histogram/crop tile blocks duplicate the source sequence** — PARTIALLY FIXED (`ccaf970`), residual recorded as debt
  - **Fixed:** `runInspectPixels` now calls `tileFlagShape`/`assertTileRegionExclusive`; `px_inspect_pixels` in `argvFor` now calls `tileFlags` — identical messages/conditions, covered by the full suite.
  - **Residual:** histogram/crop tile blocks still duplicate the exactly-one/PNG-refusal/sub-rect/resolve sequence (~25 lines each). Semantics currently identical and pinned by tests on both verbs; extraction was marked optional by the reviewer. Recorded as follow-up debt (see PR notes); not a blocker.

### Process note

- The Phase-1 post-squash phase guard flagged `plan.md` as a conductor-state
  modification. That edit was the primary's §4.7 task marking (`[x]`), not the
  subagent's (its commits touched no conductor state outside `verification/`).
  Recorded in `verification/phase-1.md`; not a code finding. Phase 2's guard
  ran clean (`ok: true`) pre-squash.

## Doc sync

- `src/cli/main.ts` help usage lines for `histogram`, `crop`, `render-diff` now show the tile-addressing alternative beside `--region` (`2deb696`).
- `conductor/product.md` scope bullet: the three verbs now described as tile-capable.
- `conductor/tech-stack.md`: dated note for this track appended in the inspection note's style.

All recorded deviations from the phases (additive scoped `rect` on
render-diff only, `px_crop` `required` loosening, verb-adapted PNG-refusal
hint, `px_render_diff` forwarding a raw `region` argv flag so the CLI raises
the exclusivity error) were inspected by the reviewer and accepted as pinned.
