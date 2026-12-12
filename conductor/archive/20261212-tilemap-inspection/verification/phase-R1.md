# Review Fixes — Round 1 (primary fast-path, §7.2)

Verdict under fix: `PASS WITH FINDINGS` (0 Critical, 0 High, 1 Medium, 2 Low).
Fast-path taken: three findings, all mechanical, no High fixed (hence no delta
re-review). Declared touch beyond plan touches: `src/mcp/**` (F1 cleanup could
not land in Phase 2, whose touches excluded it).

## F1 (Medium) — MCP tile path duplicated the CLI and drifted

- Deleted the in-process tile implementation in `src/mcp/tools.ts`
  (`hasTileAddressing` shortcut in `callTool`, `runTileInspectPixels`,
  `tileInspectToolResult`, `parseSubRect`, `mergeTileWarnings`, `tileNumber`,
  `tileUsageError`, `presentParam`) and its now-unused imports. Tile-addressed
  `px_inspect_pixels` now flows through `argvFor` → `runCli` like every other
  tool — one implementation of source/frame/warning resolution.
- Extended the `argvFor` tile-flag condition to lone `sub_rect` calls so the
  CLI's `E_USAGE` ('sub_rect requires tile_col and tile_row') fires instead of
  the param being silently dropped.
- Updated the three stale comments (file header, `argvFor`, removed block).
- Tests: four MCP↔CLI envelope-parity edge cases added to
  `test/integration/inspect-tile-scenario.test.ts` (empty `frame`, empty
  `region`, sub-rect without a cell, missing recipe file), each asserting
  deep-equal envelopes and the expected `E_*` code.

## F2 (Low) — Empty-grid message hardcoded `0x0`

- `src/core/inspect/tile.ts`: bounds now interpolate the actual dimensions
  (`empty (${columns}x${rows})`).
- Test: one-sided empty grid (`0x2`) unit case in
  `test/unit/inspect-tile.test.ts` asserting the message names `0x2`.

## F3 (Low) — Empty `sub_rect` component coerced to 0

- `src/cli/commands.ts` `parseSubRectFlag`: empty components rejected before
  conversion (`sub_rect contains a non-integer`, `E_USAGE`). The MCP duplicate
  parser disappeared with F1, so one parser remains.
- Tests: `sub_rect "0,,1,1"` error cases in `test/mcp/inspect-pixels.test.ts`
  and `test/integration/inspect-tile-cli.test.ts`.

## Verification

- `pnpm verify` — exit 0 at fix head (2026-12-12): typecheck,
  typecheck:scripts, lint (1 pre-existing warning in untouched
  `test/recipe/version-1-2.test.ts:50`), 152 test files / 1412 tests passed
  (1407 + 5 new), build.
- Goldens and `test/art/scores.json` untouched; tool count still 17; no new
  dependencies.
