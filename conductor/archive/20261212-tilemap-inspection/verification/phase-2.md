# Phase 2 Verification — CLI Mirror + Proofs

| Field | Value |
|---|---|
| Track | 20261212-tilemap-inspection — Tilemap-Aware Inspection |
| Phase | 2 — CLI Mirror + Proofs |
| Date | 2026-12-12 |
| Branch | feat/20261212-tilemap-inspection |
| Track base | f5838eaa673b4b1ed38157050788233a5624d889 |
| Head (implementation) | 65a39b0842b725733f1af663f2642459c4232fa3 (CLI mirror 21b42e44c094357a7db104f44639b939ee3f3b27, then scenario 65a39b0) |
| Result | verified |

## P2.T1 CLI mirror (FR-3)

Note on location: the `inspect-pixels` CLI verb lives in `src/cli/commands.ts`
(`runInspectPixels`), not in `src/cli/inspect.ts` (the ASCII inspector), so
the mirror was added there plus the parser and help surface, all inside
`src/cli/**`. No `src/core/**` or `src/mcp/**` file was modified.

Flag surface added:

| CLI flag | MCP twin | Semantics |
|---|---|---|
| `--layer <id>` | `layer` | Only `tilemap` (or omitted, for the sole tilemap) addresses tiles |
| `--tile-col <n>` | `tile_col` | Zero-based tile column; must be paired with `--tile-row` |
| `--tile-row <n>` | `tile_row` | Zero-based tile row; must be paired with `--tile-col` |
| `--sub-rect <x,y,w,h>` | `sub_rect` | Sub-cell rectangle relative to the cell origin; default the full cell |

- Parser: `src/cli/args.ts` gains `tileCol`/`tileRow`/`subRect` on
  `ParsedArgs`, the three value flags in `VALUE_FLAGS`, their
  `setValueFlag` cases, and their names in the unknown-flag hint.
  `--layer` already existed as a value flag.
- Wiring: `runInspectPixels` in `src/cli/commands.ts` detects tile
  addressing and, in the MCP order (half-pair → sub-rect-without-cell →
  region conflict → exactly-one-of-file/png → PNG refusal → sub-rect parse →
  recipe read), throws the identical `E_USAGE`/`E_BAD_PARAM` messages the
  MCP path produces. Tile coordinates are forwarded unvalidated
  (`Number(...)`, empty string as `NaN`) so the shared core's
  not-an-integer / out-of-grid wording is the single source. The query is
  then answered by the frozen Phase 1 core `inspectTileCell` against the
  recipe obtained through the existing `resolveRecipePixelSource` (which
  now also returns the parsed `recipe`; PNG sources carry none). No
  resolution logic is duplicated in the CLI.
- Payload: tile success is `{source, canvas, tile, rect, pixels, counts
  [, warnings]}`, `tile` inserted after `canvas`, exactly the Phase 1
  pinned shape (section D). Non-tile invocations take the unchanged path
  and keep their payload byte-for-byte (no `tile` key; asserted in tests).
- Help: `src/cli/main.ts` usage line for `inspect-pixels` shows the tile
  alternative, and the help `flags` list gains `--layer`, `--tile-col`,
  `--tile-row`, `--sub-rect`.

Tests (`test/integration/inspect-tile-cli.test.ts`, 17 tests): explicit
cell (stone identity, marker pixel at (10,2)), explicit `--layer tilemap`
and empty explicit cell (index -1, null source), auto cells (grass mask 0,
stone mask 32, empty cell null terrain/mask), sub-cell rect `2,2,2,1`
returning exactly the two known pixels, non-tile payload unchanged, and a
12-case error table — out-of-grid and negative cell, non-integer cell,
declared non-tilemap layer, unknown layer (`E_NO_SUCH_LAYER`), PNG tile
addressing (`E_BAD_PARAM`, using a `.px.json` as the `--png` value to prove
refusal before decode), partial sub-cell rect (`7,0,2,1`, never clamped),
half-pair, sub-rect without a cell, region+tile conflict, malformed
sub-rect, and a recipe with no tilemap — each asserting exit 1, the
`inspect-pixels` command tag, and the pinned `E_*` code.

## P2.T2 Additive and determinism audits (FR-5)

Golden paths were discovered with the glob `**/*.sha256` (27 files):
`test/goldens/fixtures/` (5), `test/benchmarks/<asset>/` (4), and
`test/art/` including `v2/` and `personal/` (18) — plus
`test/art/scores.json`.

| Audit | Exact command | Exit | Output |
|---|---|---:|---|
| All goldens + scores tree | `git diff f5838eaa673b4b1ed38157050788233a5624d889 -- test/goldens/fixtures test/art test/benchmarks` | 0 | (no output — empty diff) |
| Scores file alone | `git diff f5838eaa673b4b1ed38157050788233a5624d889 -- test/art/scores.json` | 0 | (no output — empty diff) |
| Audit stat cross-check | `git diff --stat f5838eaa673b4b1ed38157050788233a5624d889 -- test/goldens/fixtures test/art test/benchmarks` | 0 | (no output — empty) |

MCP tool count and non-tile payloads: the existing reachability suite
asserts `MCP_TOOLS` has length 17 and that every tool definition is
published, and the existing MCP/CLI parity tests assert non-tile payloads
are unchanged. Run after the CLI mirror landed:

| Command | Exit | Summary |
|---|---:|---|
| `pnpm exec vitest run test/mcp/reachability.test.ts test/mcp/inspect-pixels.test.ts test/integration/inspect-pixels.test.ts test/integration/inspect-tile.test.ts` | 0 | 4 files, 36 tests passed |

No new MCP verb was added (tool count stays 17), no goldens or
`test/art/scores.json` were edited, and no dependency was added.

## P2.T3 Task-scenario proof (FR-6)

`test/integration/inspect-tile-scenario.test.ts` (6 tests) writes a known
explicit tilemap recipe and a known auto tilemap recipe (16x16 canvas,
8x8 tiles, tileset `[grass, stone]`, known marker pixel at (10,2)) to a
temporary directory, then for each scenario cell executes **both**
surfaces for real: the MCP tool via `callTool('px_inspect_pixels', ...)`
and the CLI verb via `runCli(['inspect-pixels', ...])` with the tile
flags. It asserts the two envelopes are deep-equal **and** text-identical
(`cliText.trim() === JSON.stringify(mcpPayload)`), and separately asserts
the independently known identity, canvas rect, and first pixel hex.

Cells exercised: explicit stone (1,0); explicit stone (1,0) with
`sub_rect 2,2,2,1` (rect 10,2,2,1, both known pixels); auto grass (0,0)
mask 0; auto stone (1,0) mask 32; auto empty (1,1) (null source/terrain/
mask, 64 transparent pixels). A final case runs an out-of-grid cell
through both surfaces and asserts identical `E_BAD_PARAM` envelopes
naming `col 0..1`.

| Command | Exit | Summary |
|---|---:|---|
| `pnpm exec vitest run test/integration/inspect-tile-scenario.test.ts` | 0 | 1 file, 6 tests passed |
| `pnpm exec vitest run test/integration/inspect-tile-cli.test.ts` | 0 | 1 file, 17 tests passed |

## Commands

| Layer | Command | Exit | Summary |
|---|---|---:|---|
| targeted CLI tests | `pnpm exec vitest run test/integration/inspect-tile-cli.test.ts` | 0 | 17 passed |
| reachability + parity set | `pnpm exec vitest run test/mcp/reachability.test.ts test/mcp/inspect-pixels.test.ts test/integration/inspect-pixels.test.ts test/integration/inspect-tile.test.ts` | 0 | 4 files, 36 passed |
| targeted scenario tests | `pnpm exec vitest run test/integration/inspect-tile-scenario.test.ts` | 0 | 6 passed |
| lint (touched files) | `pnpm biome check src/cli/args.ts src/cli/commands.ts src/cli/main.ts test/integration/inspect-tile-cli.test.ts` and `pnpm biome check test/integration/inspect-tile-scenario.test.ts` | 0 | clean after one format fix in `src/cli/commands.ts` and one in the scenario test |
| byte-identity audit | see P2.T2 table | 0 | empty diffs |
| full verify | `pnpm verify` | 0 | typecheck + typecheck:scripts + lint (same 1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts`) + tests (152 files, 1407 passed) + build |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-5 | `pnpm verify` green; goldens + `scores.json` byte-identical; tool count unchanged (17) | P2.T2 audit table (empty diffs vs base `f5838eaa`); reachability test (17 tools); `pnpm verify` exit 0, 152 files / 1407 tests | pass |
| AC-6 | Task-scenario proof passes via MCP and CLI against a known tilemap recipe | `test/integration/inspect-tile-scenario.test.ts`: explicit, auto, empty, and sub-rect cells identical across both surfaces, plus identical structured error | pass |

FR-3 is covered by P2.T1 (CLI mirror over recipe and PNG-refusal paths,
pixel addressing unchanged); FR-5 by P2.T2; FR-6 by P2.T3.

## Deviations

None. No file outside `src/cli/**`, `test/**`, and this evidence file was
changed; in particular `src/core/**` and `src/mcp/**` are untouched
(`git diff --stat f5838eaa… -- src/cli test/integration/inspect-tile-cli.test.ts test/integration/inspect-tile-scenario.test.ts`
shows only the five Phase 2 files).

## Notes

- The CLI tile-error messages intentionally reuse the MCP wording
  (`tile_col`/`sub_rect` parameter names) so MCP and CLI error envelopes
  are identical, as the scenario proof asserts; codes and bounds match the
  Phase 1 pins either way.
- The single Biome warning in `pnpm verify` output pre-dates this phase
  and is in an untouched file (`test/recipe/version-1-2.test.ts:50`),
  the same warning recorded at Phase 1 close.

## Primary verification

Verified independently by the primary agent on 2026-12-12:

- Deterministic guard: `ok: true`, working tree clean, no state/secret
  violations, no files outside touches, `can_squash: true`, no unreported
  commits.
- Commit shape reviewed: `feat(cli)` mirror (parser + wiring + CLI tests),
  `test(integration)` MCP/CLI scenario, `docs(conductor)` evidence.
- Content review: CLI routes through the frozen Phase 1 core
  (`inspectTileCell`); the non-tile path below is untouched; usage-shape
  and PNG-refusal ordering mirrors the MCP path. No `src/core/**` or
  `src/mcp/**` changes in this phase.
- Byte-identity spot-check by primary: whole-track diff vs
  `f5838eaa` contains no golden (`*.sha256`) paths and no
  `test/art/scores.json` change; tool count stays 17 per the reachability
  suite cited in P2.T2.
- Own run: `pnpm verify` — exit 0 (typecheck, typecheck:scripts, lint with
  the same single pre-existing warning, 152 test files / 1407 tests
  passed, build).
