# Phase 2 Verification — CLI parity + end-to-end scenario (P2.T1–P2.T3)

## Summary and result

**Result: PASS.** Phase 2 is complete. The three tile-addressed verbs
(`crop`, `histogram`, `render-diff`) now work identically over the CLI:
`src/cli/commands.ts` consumes `--layer/--tile-col/--tile-row/--sub-rect`
through the same validation ordering and the same core scope resolution
(`resolveTileCellScope`, `histogramRegion`, `cropSurfaceRgba`,
`diffSurfacesRegion`) that the Phase-1 MCP path pinned, and the Phase-1 MCP
direct-core special-case in `src/mcp/tools.ts` is deleted — every tile MCP
call now routes `argvFor → runCli` like every other tool. `pnpm verify`
passes in full (155 test files / 1454 tests, both typechecks, lint, build).
No core files were touched; no new flags, dependencies, or MCP tools.

## Primary verification

- Independent `pnpm verify` re-run by the orchestrator at `df14ec9` exited 0
  (155 files / 1454 tests passed, build clean; the single biome warning is the
  pre-existing `test/recipe/version-1-2.test.ts:50` noNonNullAssertion).
- Phase guard (conductor-implement §4.7): `ok: true`, `can_squash: true`, no
  state/secret violations, all changed files inside Phase 2 Touches.
- Protected-file diff vs `3dc1828` (`test/art`, `package.json`,
  `pnpm-lock.yaml`, `src/core`) re-checked empty by the primary. The reported
  `px_render_diff` raw-`region` argv deviation was inspected: it only forwards
  a raw region param so the CLI raises the pinned exclusivity `E_USAGE`
  instead of silently dropping it; the Phase-1 direct-core block is deleted.
  Phase accepted.

Commits on `feat/20261212-tilemap-crop-diff-histogram`:

| Commit | Task(s) | Message |
| --- | --- | --- |
| `4de102f` | P2.T1.1, P2.T1.2 | `feat(cli): tile-addressed histogram/crop/render-diff, MCP routes via argv` |
| `a7d73d4` | P2.T3 | `test(cli): AC-6 tile scenario across MCP and CLI` |
| `51d52e3` | P2.T1.2, P2.T3 | `fix(test): type-narrow MCP envelope text access` (follow-up: `pnpm typecheck` requires narrowing the MCP content-block union before `.text` access; vitest alone does not typecheck) |

Base: `3dc1828` (Phase 1 squash). The test-narrowing fix landed as its own
commit rather than an amend because it spans both new test files.

## Per-task outcomes

### P2.T1.1 — CLI consumes tile addressing for the three verbs

- `runHistogram`, `runCrop`, `runRenderDiff` in `src/cli/commands.ts` each
  gained a tile branch ahead of the region path, built from shared helpers
  (`tileFlagShape`, `assertTileRegionExclusive`, `tileScopeRect`) beside the
  Phase-1 inspect helpers. Validation order mirrors `runInspectPixels` and
  the pinned Phase-1 ordering exactly: usage-shape (`E_USAGE`) → region/tile
  exclusivity (`E_USAGE`) → per-verb required/source shape → PNG refusal
  (`E_BAD_PARAM`, "Tile addressing requires a recipe tilemap layer; a PNG has
  no tilemap", hint adapted per verb) → sub-rect parse (`E_USAGE`) → core
  `resolveTileCellScope` (never clamped; unknown layer surfaces as the
  core's `E_NO_SUCH_LAYER`) → scoped core execution. Empty-string flags read
  as omitted.
- Payload key order is identical to Phase 1: histogram
  `source, canvas, rect, total, transparent, painted, colors`; crop
  `source, canvas, rect, out, width, height, bytes`; render-diff
  `source, png, canvas, rect, equal, total, mismatched, bounds` (+ optional
  `warnings`). For render-diff the `rect` key appears **only** when
  tile-addressed, inserted immediately after `canvas` (additive, AC-5);
  `total` becomes the scope count inside a scope (`mismatched`/`bounds`
  still canvas coordinates). Non-tile payloads are byte-identical to Phase 1
  (locked by the unchanged `test/integration/crop-diff.test.ts` and
  `inspect-tile-cli.test.ts` suites).
- New `test/integration/tile-verbs-cli.test.ts` (18 tests): every verb ×
  {auto layer, explicit layer, sub-rect, errors}, PNG-refusal wording,
  half-pair/lone-sub-rect/region+tile usage errors, malformed sub-rect
  text, unclamped OOB, and CLI↔MCP envelope parity for histogram and
  render-diff.

### P2.T1.2 — MCP routes tile calls through argv (special-case removed)

- Deleted the Phase-1 direct-core block from `src/mcp/tools.ts`
  (`runTileAddressed`, `TILE_VERBS`, its helpers, and the imports only it
  used). `callTool` is now uniformly `argvFor → runCli`; `argvFor` already
  emitted the four tile flags for the three verbs. One addition (see
  Deviations): `px_render_diff` emits a raw `region` flag so the
  region+tile exclusivity error reaches the CLI instead of being dropped.
- Phase-1 MCP suite `test/mcp/tile-addressed-verbs.test.ts` passes
  **unchanged** (15 tests), proving identical payloads/errors via the CLI
  path; the full MCP suites (`parity`, `reachability`) pass unchanged.

### P2.T2 — backward-compatibility audits

- **No new flags, no new MCP tools:** tool count stays **17** (asserted by
  `test/mcp/parity.test.ts`, `test/mcp/reachability.test.ts`, and
  `tile-addressed-verbs.test.ts`). No new dependencies; `package.json`
  untouched.
- **Non-tile goldens byte-stable (AC-5):**
  `git diff --name-only 3dc1828d501021ed7346638a20321762df54e8bf -- test/art`
  → **empty** (no golden touched). Additive-only `rect` on scoped
  render-diff is locked by tests in both `tile-addressed-verbs.test.ts`
  (MCP) and `tile-verbs-cli.test.ts` (CLI), plus the unscoped no-`rect`
  assertion in the scenario test.
- **Determinism:** repeated addressed calls asserted byte-identical in
  `tile-verbs-cli.test.ts` (histogram envelope, crop PNG bytes, diff
  envelope) and again in the scenario test (MCP histogram text, CLI crop
  bytes). Tile suites were also run repeatedly during development with
  identical results.

### P2.T3 — AC-6 task-scenario proof

New durable test `test/integration/tile-scenario.test.ts` (1 sequential
test, 329 lines): one 16×16 tilemap recipe (8×8 tiles, stone cell (1,0) with
marker pixel (10,2)) driven across both transports — see transcript below.

## Commands

| Command | Result |
| --- | --- |
| `pnpm verify` | **PASS** — `tsc --noEmit`, `tsc -p tsconfig.scripts.json`, `biome check .` (1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts:50`, non-null assertion), `vitest run` **155 files / 1454 tests passed**, `tsc -p tsconfig.build.json` (build). Duration ~77s. |
| `pnpm vitest run test/integration/tile-scenario.test.ts test/integration/tile-verbs-cli.test.ts test/mcp/tile-addressed-verbs.test.ts` | PASS (34 tests) |
| `pnpm vitest run test/mcp/tile-addressed-verbs.test.ts test/integration/inspect-tile-cli.test.ts test/integration/crop-diff.test.ts test/mcp/reachability.test.ts` | PASS (62 tests) |
| `pnpm vitest run test/integration/tile-scenario.test.ts test/integration/tile-verbs-cli.test.ts test/mcp/tile-addressed-verbs.test.ts test/mcp/parity.test.ts test/mcp/reachability.test.ts` | PASS (59 tests) |
| `git diff --name-only 3dc1828d501021ed7346638a20321762df54e8bf -- test/art` | Empty (no golden changes) |

The known timing flakes (`test/smoke/binaries.test.ts`,
`test/benchmarks/performance.test.ts`) did **not** trigger in the final
`pnpm verify` run; no budgets were touched.

## Acceptance criteria

| AC | Criterion | Phase-2 evidence |
| --- | --- | --- |
| **AC-4 (CLI half)** | CLI `--tile-col/--tile-row` scope histogram/crop/render-diff identically to MCP | `tile-verbs-cli.test.ts`: scoped counts/crops/diffs match the Phase-1 constants; histogram and render-diff envelopes deep-equal across transports. |
| **AC-5** | Additive `rect` echo on scoped render-diff only; non-tile payloads byte-stable | Key-order assertions (scoped has `rect` after `canvas`; unscoped has no `rect` key) in `tile-verbs-cli.test.ts` + scenario; unchanged `crop-diff.test.ts`; empty `test/art` diff vs `3dc1828`. |
| **AC-6** | End-to-end task scenario over one tilemap recipe, scripted and reproducible | `test/integration/tile-scenario.test.ts` — transcript below; runs in `pnpm verify`. |

## P2.T3 transcript (AC-6 scenario)

`test/integration/tile-scenario.test.ts` → *"runs render -> histogram ->
crop -> scoped diff -> errors -> determinism"* — **1 passed**:

1. **Render** the tilemap recipe via MCP `px_render` → `base.png`.
2. **Per-cell histogram** of cell (1,0) via MCP → `rect {x:8,y:0,w:8,h:8}`,
   `total 64`, `painted 64`; same scope via CLI → envelopes deep-equal.
3. **Crop** cell (1,0) via CLI → 8×8 PNG, marker #666666 at cell-local (2,2);
   sub-rect `2,2,1,1` marker crop via MCP and CLI → byte-identical files.
4. **Tamper** canvas pixel (10,2) to magenta → `tampered.png`; scoped
   `render-diff` via MCP → `rect` echoed, `total 64`, `mismatched 1`,
   `bounds {x:10,y:2,width:1,height:1}`; via CLI → identical envelope;
   unscoped CLI diff → `total 256`, no `rect` key.
5. **Structured errors**: CLI OOB cell (5,0) → `E_BAD_PARAM`; CLI unknown
   layer → `E_NO_SUCH_LAYER` (core code) and no output file written; MCP
   render-diff on tilemap-free recipe → `E_BAD_PARAM`; MCP region+tile →
   `E_USAGE` "Pass either region or tile addressing, not both"; CLI
   half-pair → `E_USAGE` "Pass tile_col and tile_row together".
6. **Determinism**: repeated MCP histogram → identical envelope text;
   repeated CLI crop → byte-identical PNG.

## Deviations

| File | Reason |
| --- | --- |
| `src/mcp/tools.ts` | `px_render_diff` now also emits a raw `region` argv flag when present. Required so the region+tile exclusivity `E_USAGE` surfaces through the CLI (Phase-1 MCP emitted it from the special-case). Without it the region would be silently dropped on that one verb, breaking the pinned error ordering. This is inside `Touches` (`src/mcp/**`) and is additive only. |
| `test/integration/tile-verbs-cli.test.ts` (commit `51d52e3`) | Type-narrowing fixup commit separate from P2.T1/P2.T3 commits; `pnpm typecheck` (part of `pnpm verify`) rejects `.text` access on the MCP content-block union. No behavior change. |

No core files (`src/core/**`) were modified. No scope beyond the brief's
`Touches` (`src/mcp/**`, `src/cli/**`, `test/**`, this evidence file) was
entered.

## Notes

- Phase-1 semantics were treated as frozen: payload shapes/key orders,
  error codes/messages/hints, and validation ordering are mirrored from
  `verification/phase-1.md`, not re-derived. Unknown-layer errors surface
  the core's `E_NO_SUCH_LAYER` on both transports (previously asserted as
  `E_BAD_PARAM` in a first draft of the scenario test and corrected).
- The `render-diff` tile branch checks required `--file`/`--png` before
  sub-rect parsing (mirroring inspect's source-shape-first order), while
  histogram/crop check usage shape first — all per the Phase-1 pin.
- Follow-up (out of Phase-2 scope, already true in Phase 1): the pinned
  PNG-refusal hint for render-diff reads "…or read the PNG with region.",
  which is awkward for a diff verb; left as pinned.
