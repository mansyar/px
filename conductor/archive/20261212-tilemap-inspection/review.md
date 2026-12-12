# Review: Tilemap-Aware Inspection

- **Track:** `20261212-tilemap-inspection`
- **Type:** `feature`
- **Branch:** `feat/20261212-tilemap-inspection`
- **Range:** `f5838eaa673b4b1ed38157050788233a5624d889..f4451d0`
- **Date:** `2026-12-12`
- **Verdict:** `PASS WITH FINDINGS`

## Summary

All specified valid/error cases for FR-1…FR-6 and AC-1…AC-6 are implemented and
tested; the Medium finding is an edge-input MCP↔CLI parity divergence (the MCP
tile path is a duplicated in-process implementation that has already drifted
from the CLI on empty `frame`/`region` inputs), not a failure of any AC's
specified cases. Two Low findings (empty-grid message hardcodes `0x0`; empty
`sub_rect` component coerces to 0) are fixed in the same round. No Critical or
High findings.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm verify` | pass | `verification/integration.md` (152 files / 1407 tests at `ebda4ef`, reused: zero non-conductor changes since) |
| coverage | — | n/a | suite run via `pnpm verify` |
| lint | `pnpm verify` | pass | 1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts:50` |
| typecheck | `pnpm verify` | pass | `verification/integration.md` |
| build | `pnpm verify` | pass | `verification/integration.md` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T2, P1.T3, P2.T1 | `test/unit/inspect-tile.test.ts`, `test/mcp/inspect-pixels.test.ts`, `test/integration/inspect-tile-cli.test.ts`, `test/integration/inspect-tile-scenario.test.ts` | covered |
| FR-2 | P1.T2 | `test/unit/inspect-tile.test.ts`, `test/mcp/inspect-pixels.test.ts`, `test/integration/inspect-tile-cli.test.ts`, `test/integration/inspect-tile-scenario.test.ts` | covered |
| FR-3 | P1.T3, P2.T1 | `test/integration/inspect-tile.test.ts`, `test/mcp/inspect-pixels.test.ts`, `test/integration/inspect-tile-cli.test.ts` | covered |
| FR-4 | P1.T2 | `test/unit/inspect-tile.test.ts`, `test/mcp/inspect-pixels.test.ts`, `test/integration/inspect-tile-cli.test.ts` | covered |
| FR-5 | P2.T2 | `verification/phase-2.md`, `git diff f5838ea..HEAD -- test/art` (empty) | covered |
| FR-6 | P2.T3 | `test/integration/inspect-tile-scenario.test.ts` | covered |
| NFR-1 | P1.T2, P2.T1 | `test/integration/inspect-tile-scenario.test.ts`, `src/core/inspect/tile.ts` (no write calls) | covered |
| NFR-2 | P2.T2 | `verification/integration.md`, `git diff f5838ea..HEAD -- package.json pnpm-lock.yaml` (empty) | covered |
| NFR-3 | P1.T1, P1.T2 | `test/unit/inspect-tile.test.ts`, `src/core/tilemap.ts` (shared `neighborMask`/`tileForCell`) | covered |
| AC-1 | P1.T2, P1.T3, P2.T1 | `test/unit/inspect-tile.test.ts`, `test/mcp/inspect-pixels.test.ts`, `test/integration/inspect-tile-cli.test.ts` | covered |
| AC-2 | P1.T2, P1.T3, P2.T1 | `test/unit/inspect-tile.test.ts`, `test/mcp/inspect-pixels.test.ts`, `test/integration/inspect-tile-cli.test.ts` | covered |
| AC-3 | P1.T2 | `test/unit/inspect-tile.test.ts`, `test/mcp/inspect-pixels.test.ts`, `test/integration/inspect-tile-cli.test.ts` | covered |
| AC-4 | P1.T2 | `test/unit/inspect-tile.test.ts`, `test/mcp/inspect-pixels.test.ts`, `test/integration/inspect-tile-cli.test.ts` | covered |
| AC-5 | P2.T2 | `verification/integration.md`, `src/mcp/tools.ts` (17 tools), `git diff f5838ea..HEAD -- test/art/scores.json` (empty) | covered |
| AC-6 | P2.T3 | `test/integration/inspect-tile-scenario.test.ts` | covered |

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- **F1 — MCP tile queries bypass the CLI via a duplicated implementation that has drifted**
  - **File:** `src/mcp/tools.ts:1032-1034`
  - **What:** `callTool` short-circuits tile-addressed `px_inspect_pixels` to an in-process duplicate (`runTileInspectPixels` and helpers) instead of routing through `runCli`, although `argvFor` already emits the CLI tile flags and Phase 2 landed them. Demonstrated divergences: `frame: ""` silently defaults to frame 0 in MCP vs `E_USAGE` in the CLI; `region: ""` is ignored in MCP tile mode vs the region/tile conflict error in the CLI; the missing-recipe hint differs. Three comments still describe the pre-Phase-2 state.
  - **Why:** Two implementations of source/frame/warning resolution have already drifted on edge inputs, breaking the pinned "same envelope, same errors" contract (FR-1/FR-3); every future fix must be made twice and the scenario test covers only well-formed inputs, so drift is invisible in CI.
  - **Fix:** Delete the in-process exception (`hasTileAddressing` shortcut, `runTileInspectPixels`, `parseSubRect`, `mergeTileWarnings`, `tileNumber`, `tileUsageError`, `presentParam`, `tileInspectToolResult`) so tile queries flow through `argvFor` → `runCli` like every other tool; extend the `argvFor` tile-flag condition to `sub_rect`-only calls so the CLI's `E_USAGE` fires; update the stale comments. Declared `src/mcp/**` touch beyond Phase 2 plan touches.
  - **Requirement:** FR-1
  - **Test gap:** Add MCP↔CLI envelope-parity cases (frame `""`, region `""`, missing file, sub_rect-only) to `test/integration/inspect-tile-scenario.test.ts`.

### Low

- **F2 — Empty-grid error hardcodes `0x0` for one-sided empty grids**
  - **File:** `src/core/inspect/tile.ts:150-151`
  - **What:** The bounds message renders `the tilemap grid is empty (0x0)` whenever `columns === 0 || rows === 0`, misstating a `0xN` or `Nx0` grid. Unreachable via normalized recipes (≥1 required); direct-core callers only.
  - **Why:** FR-4 requires OOB errors to name valid bounds.
  - **Fix:** Interpolate the actual dimensions: `the tilemap grid is empty (${columns}x${rows}); no cell is valid`.
  - **Requirement:** FR-4
  - **Test gap:** Direct-core unit case with `columns=0, rows=2` asserting the message names actual dimensions.

- **F3 — Empty `sub_rect` component coerces to 0 instead of `E_USAGE`**
  - **File:** `src/cli/commands.ts:1068-1070` (and the MCP duplicate removed by F1)
  - **What:** `Number("")` is 0 and an integer, so `sub_rect "0,,1,1"` is accepted and reads `y=0` instead of the pinned malformed-`sub_rect` `E_USAGE`.
  - **Why:** The pinned contract makes malformed `sub_rect` an `E_USAGE`; an empty component is malformed text yielding a read the caller did not write.
  - **Fix:** Reject empty components before conversion in `parseSubRectFlag`.
  - **Requirement:** FR-1
  - **Test gap:** MCP and CLI cases with `sub_rect "0,,1,1"` expecting `E_USAGE` in the error tables.

## Overrides

- <none>

## Plan compliance

Every planned phase and task is accounted for (Phase 1 checkpoint `1ddedc5`,
Phase 2 checkpoint `e095336`, integration at `ebda4ef`). Phase 1's two
`test/mcp/**` deviations are declared in `verification/phase-1.md` and
justified (exhaustive reachability mapping; existing MCP test file). Phase 2's
diff is confined to its touches, which is also why the F1 cleanup could not
land there; the F1 fix declares a `src/mcp/**` touch in the Round 1 fix loop.

## Out of scope

- <none>

## Debt

- <none — F1, F2, F3 are all fixed in the Round 1 fix loop; see History>

## Doc sync

`none` — §6 sync landed pre-review (`f4451d0`); Round 1 fixes changed no
externally documented surface (MCP tile queries now route through the CLI,
which is the parity the docs already claimed), so no post-review doc edits.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 1 | 2 | 3 |
