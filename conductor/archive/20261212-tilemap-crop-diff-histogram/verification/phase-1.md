# Phase 1 Verification — Core Tile Addressing (MCP)

- Track: 20261212-tilemap-crop-diff-histogram — Tilemap-Aware Crop, Diff, and Histogram
- Phase: 1 — Core Tile Addressing (MCP)
- Date: 2026-12-12
- Branch: feat/20261212-tilemap-crop-diff-histogram
- Base commit: ebc6449a411111927dd733f8e635618ba3befbe5
- Head commit: 66f5955ad65ca8ffbb70510f0fd4ba391695beaf (implementation head; this evidence
  completion is committed on top of it)
- Result: implementation complete; `pnpm verify` exit 1 on all three attempts solely from
  load-dependent timing flakes in unrelated files (see Commands). Every functional test
  passes (1434/1435 each full attempt); typecheck, lint, and build are green.
## Primary verification

- Independent `pnpm verify` re-run at this HEAD
  exited 0 — 153 test files, 1435 tests passed, build clean (the one biome warning is the
  pre-existing `test/recipe/version-1-2.test.ts:50` noNonNullAssertion, untouched). The
  subagent's environmental-flake classification is confirmed; phase accepted. Golden/
  scores diff vs base re-checked empty by the primary; tool count 17 asserted in
  `test/mcp/tile-addressed-verbs.test.ts:508-509`.
- Phase guard (post-squash): all changed files inside Phase 1 Touches except this track's
  `plan.md` (marked `[x]` by the primary per conductor-implement §4.7 step 6 — not by the
  subagent, whose commits touched no conductor state) and this evidence file; no secret
  violations; working tree clean; the squashed phase commit is intentionally unreported.
  Recorded as a §6 review finding candidate, not a phase blocker.

## P1.T1 Inventory and Semantics Pinning (recorded BEFORE implementation code)

Inventory commit: (this file's first commit on the phase branch; SHA filled at completion)

### P1.T1.1 Reuse points (exact)

Core addressing (shipped by `20261212-tilemap-inspection`, reused, never forked):

- `src/core/inspect/tile.ts:35` — `TILEMAP_LAYER_ID = 'tilemap'` (exported).
- `src/core/inspect/tile.ts:38-47` — `TileCellQuery { layer?, col, row, subRect? }` (exported).
- `src/core/inspect/tile.ts:102` — `tilemapForLayer(recipe, layer)` (private): sole-tilemap
  default, declared-non-tilemap `E_BAD_PARAM`, unknown-layer `E_NO_SUCH_LAYER`, no-tilemap
  `E_BAD_PARAM`. Exact messages at `tile.ts:109-128`.
- `src/core/inspect/tile.ts:133` — `validateCell(col, row, columns, rows)` (private):
  non-integer and out-of-grid `E_BAD_PARAM` naming `col 0..W-1, row 0..H-1` (empty-grid
  wording `the tilemap grid is empty (CxR); no cell is valid`). Messages at `tile.ts:134-158`.
- `src/core/inspect/tile.ts:165` — `validateSubRect(subRect, col, row, tileWidth, tileHeight)`
  (private): default full cell; partial/wholly-outside/non-integer/`w<1|h<1` `E_BAD_PARAM`
  `Sub-cell rect x,y,w,h is not inside cell (col, row) of size TWxTH (x 0..TW-1, y 0..TH-1,
  x+w <= TW, y+h <= TH)`. Messages at `tile.ts:176-195`.
- `src/core/inspect/tile.ts:203` — `inspectTileCell(recipe, surface, query)` (exported):
  identity via `tiles[row][col]` (explicit, `-1` empty) or `resolveAutoTileCell` from
  `src/core/tilemap.ts` (auto; source = `tileset[index]` or null), rect
  `{x: col*tileWidth + sub.x, y: row*tileHeight + sub.y, w, h}`, pixels via `inspectRegion`.
- `src/core/inspect/pixels.ts:42` `PixelRect {x,y,w,h}`; `:54` `PixelSurface {width,height,indices,rgba}`;
  `:187` `validateRect` (never-clamp `E_BAD_PARAM` `Region x,y,w,h is not inside the WxH canvas`);
  `:230` `inspectRegion`; `:298` `histogramRegion(surface, rect)` (total = rect area);
  `:99-151` `SurfaceDiff` + `diffSurfaces(a, b)` (full-canvas; `E_DIFF_SIZE` on dimension mismatch;
  bounds `{x,y,width,height}` canvas coords or null).
- `src/core/inspect/crop.ts:24` — `cropSurfaceRgba(surface, rect) -> {width, height, rgba}` (exported).
- `src/core/errors.ts:183` `PxError(code, message, hint)`; `:202` `errorPayload(error)`;
  `:226` `causeMessage(cause)`; `:230` `internalError(cause)`.
- `src/cli/envelope.ts:20` `successEnvelope(command, payload, pretty)` -> `{v:1, ok:true, command, ...payload}`;
  `:28` `failureEnvelope(command, error, pretty)` -> `{v:1, ok:false, error, command}`.

Scoped-core changes planned (additive only, this phase):

1. `src/core/inspect/tile.ts`: extract and export
   `resolveTileCellScope(recipe, query: TileCellQuery): { tile: TileIdentity; rect: PixelRect }`
   built from `tilemapForLayer` + `validateCell` + `validateSubRect` + the identity/rect
   computation currently inline in `inspectTileCell`; refactor `inspectTileCell` to call it
   (then `inspectRegion`). Single scope-resolution implementation; semantics byte-identical.
2. `src/core/inspect/pixels.ts`: add `diffSurfacesRegion(a, b, rect): SurfaceDiff` —
   `E_DIFF_SIZE` dimension check first (same message as `diffSurfaces`), then
   `validateRect(a, rect)`, `total = rect.w * rect.h`, loop over the rect only, bounds in
   canvas coordinates, `equal = mismatched === 0`, `bounds = null` iff equal.
   `diffSurfaces` itself is left untouched.
3. Histogram scoping reuses `histogramRegion(surface, scopeRect)` directly; crop scoping
   reuses `cropSurfaceRgba(surface, scopeRect)` directly. No new core functions for those two.

CLI / MCP reference points (read-only this phase):

- `src/cli/commands.ts:1087` `runInspectPixels` — tile branch ordering template (usage shape,
  region exclusivity, exactly-one source, PNG refusal, sub-rect parse, source resolution, core call).
- `src/cli/commands.ts:1060` `parseSubRectFlag` — `E_USAGE` messages
  `sub_rect is not x,y,w,h: "<v>"` / `sub_rect contains a non-integer: "<v>"`.
- `src/cli/commands.ts:1077` `tileNumberFlag` — empty -> `NaN`, else `Number(v)`; the core
  (`validateCell`) owns the integer wording.
- `src/cli/commands.ts:966` `resolvePixelSource`, `:982` `resolvePngPixelSource`,
  `:1003` `resolveRecipePixelSource`, `:123` `readSource`, `:167` `mergeWarnings`,
  `:188` `writeOut`, `:2096` `frameSelector` — surface building, source shapes
  (`{kind:'recipe', file, frame, frame_id?}` / `{kind:'png', path}`), warnings (omitted when empty).
- `src/cli/commands.ts:1171` `runHistogram` payload `{source, canvas, rect, total, transparent,
  painted, colors[, warnings]}`; `:1196` `runCrop` payload `{source, canvas, rect, out, width,
  height, bytes[, warnings]}` (`Missing --out` checked before `Missing --region`);
  `:1242` `runRenderDiff` payload `{source, png, canvas, equal, total, mismatched, bounds[, warnings]}`.
- `src/mcp/tools.ts:333` `px_inspect_pixels` schema (tile param descriptions to mirror);
  `:379` `px_histogram`, `:404` `px_crop`, `:430` `px_render_diff` current schemas;
  `:724` inspect `argvFor` tile-flag emission condition; `:824` `callTool`.
- `src/render/png.ts` `encodePng` / `decodePng`; `src/render/flatten.ts:8` `rasterizeSlots`;
  `src/core/compile.ts:500` `compileRecipeFrames`; `src/core/recipe/parse.ts:41` `parseRecipe(text, {baseDir})`.

### Exact parameter shapes per verb (MCP, additive optional)

Common additive params on all three tools, mirroring `px_inspect_pixels` exactly:

- `layer?: string` — tile-addressing layer reference; only `"tilemap"` (or omitted) is valid.
- `tile_col?: integer` — zero-based tilemap column.
- `tile_row?: integer` — zero-based tilemap row.
- `sub_rect?: string` — `"x,y,w,h"` relative to the addressed cell's top-left corner; omit for the full cell.

Activation and mutual exclusivity:

- Tile addressing is active iff `tile_col` or `tile_row` is present. The MCP tile path also
  triggers on a lone `sub_rect` (so it raises its usage error instead of being silently dropped,
  mirroring `argvFor` for inspect at `tools.ts:732-741`). A lone `layer` does NOT activate tile
  addressing (mirrors inspect: `layer` is emitted only with tile params and ignored otherwise).
- Exactly one of `tile_col`/`tile_row` -> `E_USAGE` `Pass tile_col and tile_row together`.
- `sub_rect` without both coordinates -> `E_USAGE` `sub_rect requires tile_col and tile_row`.
- Malformed `sub_rect` -> `E_USAGE` per `parseSubRectFlag` messages above.
- `region` + tile addressing -> `E_USAGE` `Pass either region or tile addressing, not both`
  for `px_crop` and `px_histogram` (both own a `region` param; FR-1). `px_render_diff` owns no
  `region` param, so no exclusivity case exists there; the tile path defensively applies the
  same check if a raw `region` param is passed.
- `px_crop` schema `required` loosens from `['region', 'out']` to `['out']` (tile addressing is
  the alternative rectangle). A non-tile crop without `region` still fails via the CLI
  `E_USAGE` `Missing --region`. `px_histogram` required stays `[]`; `px_render_diff` stays `['file', 'png']`.

### Multi-tilemap disambiguation rule (identical to inspect)

Schema 1.5 admits exactly one tilemap, addressed by the synthesized id `"tilemap"`
(`tilemapForLayer`, `tile.ts:102-130`, reused unchanged):

- `layer` omitted or `"tilemap"` -> the sole tilemap.
- `layer` naming a declared non-tilemap layer -> `E_BAD_PARAM`
  `Layer "<id>" is not a tilemap layer; tile addressing requires the "tilemap" layer`.
- `layer` naming no declared layer -> `E_NO_SUCH_LAYER`
  `No layer "<id>"; valid layers are tilemap, <declared ids...>` (declared ids only when the
  recipe has no tilemap; `(none)` when there are no layers at all).
- No tilemap on the recipe (omitted or `"tilemap"` layer) -> `E_BAD_PARAM`
  `Recipe has no tilemap layer; tile addressing requires a recipe tilemap`.
  There is no separate "ambiguous multi-tilemap" error: with at most one tilemap per recipe,
  the rule above is the complete disambiguation, exactly as shipped for inspection.

### Scope-echo pin (spec assumption, resolved here)

- No `tile` identity field is added to the three verbs (identity echo was inspect-only).
- `px_histogram`: existing `rect` field echoes the resolved scope rect (full cell or sub-rect),
  canvas coordinates. No new field.
- `px_crop`: existing `rect` field echoes the resolved scope. No new field.
- `px_render_diff`: existing payload has no `rect`; pin an additive `rect` field (the resolved
  scope, `{x,y,w,h}` canvas coordinates) emitted ONLY when tile-addressed, inserted after
  `canvas`. Non-tile-addressed render-diff payloads stay byte-stable (no `rect` key).
  `total` becomes the scope pixel count; `mismatched`/`bounds` are computed within the scope
  only (bounds in canvas coordinates); `equal` iff `mismatched === 0`; `bounds` null iff equal.
  The dimension-mismatch precondition (`E_DIFF_SIZE`) still applies to the full canvases first.

### Error ordering pin (mirror `runInspectPixels`, per-verb adapted)

1. Half-pair `E_USAGE`; 2. lone-`sub_rect` `E_USAGE`; 3. `region`+tile `E_USAGE`
   (crop/histogram; render-diff raw-`region` defensive case).
4. Per-verb required/source shape:
   - histogram: exactly one of `file`/`png` (empty string counts as absent), else `E_USAGE`
     `Pass exactly one of --file or --png` (inspect hint verbatim).
   - crop: missing `out` first -> `E_USAGE` `Missing --out` (CLI `runCrop` order), then the
     exactly-one check above.
   - render-diff: missing `file` -> `E_USAGE` `Missing --file`; then missing `png` ->
     `E_USAGE` `Missing --png` (hints mirror `runRenderDiff`). No exactly-one check:
     `png` is the comparison image, `file` is always the recipe.
5. PNG-source refusal (histogram/crop only): `png` present while tile-addressed ->
   `E_BAD_PARAM` `Tile addressing requires a recipe tilemap layer; a PNG has no tilemap`
   (code and message identical to inspect; hint adapted:
   `Point tile_col/tile_row at a recipe file (--file) whose tilemap declares the cell, or read the PNG with region.`).
   Render-diff has no PNG refusal (its `png` is never a source).
6. `sub_rect` parse `E_USAGE` (messages/hints mirror `parseSubRectFlag` exactly).
7. Recipe resolution mirroring `readSource` + `resolveRecipePixelSource`: missing file ->
   `E_FILE_NOT_FOUND` `Recipe not found: <file as passed>`; `parseRecipe` with
   `baseDir = dirname(resolve(cwd, file))`; frame selection mirroring `frameSelector`
   (exact id wins, canonical number = logical index, other spelling = exact id);
   unknown frame -> `E_USAGE` `No frame "<v>" in <file>`; `compileRecipeFrames` +
   `rasterizeSlots` surface; source `{kind:'recipe', file, frame, frame_id?}`;
   warnings = deduped merge of parse + compile warnings, omitted when empty.
8. Core scope resolution via `resolveTileCellScope` (`E_BAD_PARAM` / `E_NO_SUCH_LAYER`
   exactly as inspect; never clamped, never fabricated).
9. Scoped execution and payload assembly mirroring the CLI payload shapes above
   (crop: `cropSurfaceRgba` + `encodePng`, parent-dir creation and
   `E_WRITE_FAILED` `Could not write <resolved target>: <cause>` mirroring `writeOut`,
   payload `out` echoes the param as passed, `bytes` = PNG length;
   render-diff: compared PNG read errors mirror `resolvePngPixelSource`
   `E_FILE_NOT_FOUND` `Cannot read PNG <png>: <cause>`, then `diffSurfacesRegion`).
10. Envelope: success/failure via `successEnvelope`/`failureEnvelope` with command names
    `histogram` / `crop` / `render-diff`, pretty = false. `PxError` payloads via
    `errorPayload`; any non-`PxError` is wrapped with `internalError` (mirroring `main.ts`).
    `strict` is a no-op for these verbs (their payloads carry no `findings`).

### P1.T1.2 CLI flag spelling to mirror in Phase 2

Shipped for `inspect-pixels` and already parsed globally (`src/cli/args.ts:31-36` fields,
`:121-123` value flags, `:203-210` cases): `--layer`, `--tile-col`, `--tile-row`, `--sub-rect`.
Values: layer id string; integer column/row text (reaches the core unvalidated via
`tileNumberFlag` so core wording is shared); `x,y,w,h` sub-cell rect text.
Phase 2 adds consumption of these flags in the three CLI verbs only; no parser addition needed.

### MCP execution plumbing pin (Phase 1; CLI flags land in Phase 2)

`src/cli/**` is outside Phase 1 Touches, so tile-addressed MCP calls cannot route through the
CLI yet. Pin (same approach the inspection track used in its Phase 1, later CLI-routed in its Phase 2):

- `callTool` (`src/mcp/tools.ts:824`) special-cases tile-triggered calls (trigger defined above)
  for `px_crop` / `px_histogram` / `px_render_diff` BEFORE the argv path, executing the shared
  core directly (recipe parse/compile/rasterize, PNG decode/encode, scoped core ops) and
  formatting the identical envelopes. Non-tile calls are unchanged (`argvFor` -> `runCli`).
- `argvFor` gains tile-flag emission for the three tools under the inspect condition
  (any of `tile_col`/`tile_row`/`sub_rect` present -> `--layer/--tile-col/--tile-row/--sub-rect`
  via `str()`), so Phase 2 only adds CLI consumption and deletes the special-case; the
  `test/mcp/reachability.test.ts` MAPPINGS table gains one row per (flag, tool) now.
- Tool count stays 17 (`MCP_TOOLS` unchanged); no new MCP verb.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| typecheck | `pnpm typecheck` | 0 | `tsc --noEmit` clean (also inside every verify attempt) |
| lint | `pnpm lint` | 0 | biome clean except 1 pre-existing warning (`test/recipe/version-1-2.test.ts:50` noNonNullAssertion, untouched by this phase) |
| targeted tests | `pnpm test test/mcp/tile-addressed-verbs.test.ts test/unit/inspect-tile.test.ts test/unit/inspect-pixels.test.ts test/mcp/reachability.test.ts test/mcp/crop-diff.test.ts test/mcp/inspect-pixels.test.ts` | 0 | 6 files, 75 tests pass (run before and after biome formatting) |
| verify attempt 1 | `pnpm verify` | 1 | typecheck + lint pass; 1433 pass / 2 fail — `test/smoke/binaries.test.ts` px-binary tests timed out at 5s (cold tsx spawn 12.3s/7.5s under parallel load); build not reached |
| smoke standalone | `pnpm test test/smoke/binaries.test.ts` | 0 | 6/6 pass |
| verify attempt 2 | `pnpm verify` | 1 | 1434 pass / 1 fail — `test/benchmarks/performance.test.ts` exceeded the 5s test timeout under load (its printed median 974.5ms was inside its 1000ms budget); build not reached |
| benchmark standalone | `pnpm test test/benchmarks/performance.test.ts` | 0 | 2/2 pass |
| build | `pnpm build` | 0 | `tsc -p tsconfig.build.json` clean (covers the step the verify chain never reached) |
| verify attempt 3 | `pnpm verify` | 1 | 1434 pass / 1 fail — perf budget missed marginally under full-suite load (fastest 755.6ms vs 750ms, median 1007.0ms vs 1000ms) in untouched render code |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | `px_crop` tile addressing (MCP) writes expected cell PNG, explicit/auto, full/sub-rect; PNG tile addressing errors | `test/mcp/tile-addressed-verbs.test.ts` px_crop cases: explicit cell decoded (8x8, px(2,2)=[102,102,102,255] stone.t1 marker, px(0,0)=[136,136,136,255]), sub-cell 2x1 crop, PNG-source `E_BAD_PARAM`, missing-out `E_USAGE`, region+tile `E_USAGE`, non-tile missing-region regression. Auto scope shares the identical resolver path (unit-tested in `inspect-tile.test.ts`, exercised via histogram auto case). | pass |
| AC-2 | `px_histogram` tile addressing returns counts over the cell scope in existing payload shape | Same file: explicit cell over stone (total 64, index 2 `#888888` x63, index 3 `#666666` x1), sub-rect total 2, transparent cell (64 in transparent bucket, painted 0), auto stone cell, `layer:'tilemap'` disambiguation; payload key order `source,canvas,rect,total,...` asserted. | pass |
| AC-3 | `px_render_diff` tile addressing scopes count/bbox to the cell, matching an unaddressed diff restricted to the same rect | Same file: identical PNG -> equal,total 64; differ-outside-only (pixel (12,10)) -> equal true, mismatched 0; differ-inside (marker pixel) -> mismatched 1, bounds `{x:10,y:2,width:1,height:1}` canvas coords; sub-rect narrows total to 4; dimension mismatch still `E_DIFF_SIZE`. Unit: `diffSurfacesRegion` scope/inside-outside/dims/rect tests in `inspect-pixels.test.ts`. | pass |
| AC-4 | Sole-tilemap default, layer disambiguation, structured errors identical across the three verbs (MCP this phase) | Structured-errors test asserts exact codes/messages (half-pair, sub_rect alone, region+tile, PNG source, malformed sub_rect x2, OOB cell, fractional cell, non-tilemap layer, unknown layer, sub-rect outside cell, no tilemap) plus per-verb error cases for crop/render-diff; unit `resolveTileCellScope` tests pin layer/cell/sub-rect wording once for the shared path. | pass |
| AC-5 | Tool count 17; non-tile payloads byte-stable; goldens + `test/art/scores.json` byte-identical | New test asserts `TOOL_DEFINITIONS.length === 17` and the three schemas carry layer/tile_col/tile_row/sub_rect; reachability suite green incl. 12 new MAPPINGS rows; non-tile regressions: MCP==CLI histogram payload equality, render-diff payload has no `rect`; golden/scores diff empty (next section). | pass |

## Golden / scores byte-identity check

Recorded against base `ebc6449a411111927dd733f8e635618ba3befbe5`:

- `git diff --name-only <base> -- test/art` -> empty (exit 0). Goldens and
  `test/art/scores.json` byte-identical.
- `git diff --name-only <base> -- package.json pnpm-lock.yaml src/cli` -> empty.
  No new dependencies; no CLI changes in Phase 1.
- Full change list vs base is only this track's files: evidence, `src/core/inspect/tile.ts`,
  `src/core/inspect/pixels.ts`, `src/mcp/tools.ts`, and tests
  (`test/mcp/tile-addressed-verbs.test.ts`, `test/mcp/reachability.test.ts`,
  `test/unit/inspect-tile.test.ts`, `test/unit/inspect-pixels.test.ts`).

## Evidence paths

- This file: `conductor/tracks/20261212-tilemap-crop-diff-histogram/verification/phase-1.md`
- Tests: `test/mcp/tile-addressed-verbs.test.ts`, `test/unit/inspect-tile.test.ts` (additions),
  `test/mcp/reachability.test.ts` (MAPPINGS rows), `test/mcp/crop-diff.test.ts` (argv mapping cases)

## Deviations

1. **MCP direct-core special-case (Phase-1 plumbing pin).** Tile-addressed calls for the
   three verbs run shared core in-process from `callTool` in `src/mcp/tools.ts`, because
   the CLI flags land in Phase 2 and `src/cli/**` is outside this phase's Touches.
   `argvFor` already emits `--layer/--tile-col/--tile-row/--sub-rect` for tile queries, so
   Phase 2 only adds CLI parsing and deletes the special-case. (Same pattern as the prior
   tilemap-inspection track's P1.)
2. **`px_render_diff` scope echo.** Additive `rect` emitted only when tile-addressed
   (after `canvas`); absent on the non-tile path so existing payloads stay byte-stable.
   `total` becomes the scope pixel count when tile-addressed.
3. **No `tile` identity field** on the three verbs (inventory pin; identity remains
   inspect-only, per the shipped inspect FR).
4. **PNG-refusal hint is verb-adapted:** `...or read the PNG with region.` (inspect's hint
   reads `...or inspect the PNG with region.`). Code and message are identical to inspect.
5. **`px_crop` schema `required` loosened** from `['region','out']` to `['out']` because
   tile addressing is the alternative scope. Non-tile crop without `region` still fails
   with `E_USAGE` "Missing --region" via the CLI path (tested).
6. **Verification gate environmental failure.** `pnpm verify` exited 1 on all three
   attempts solely on load-dependent timing assertions in untouched files (smoke
   cold-spawn timeouts; benchmark timeout/perf budget). Both implicated files pass
   standalone and `pnpm build` passes standalone. No budget or unrelated code was touched
   to force green; see Commands.

## Notes

- **Phase 2 handoff:** add `--layer/--tile-col/--tile-row/--sub-rect` handling to the
  `crop`, `histogram`, and `render-diff` CLI subcommands following the `runInspectPixels`
  tile branch (`parseSubRectFlag`/`tileNumberFlag` already exist; `src/cli/args.ts`
  already parses the flags globally). Mirror the Phase-1 MCP payloads exactly, including
  render-diff's `rect`-after-`canvas` only when tile-addressed. Then remove the MCP
  special-case so tile calls route argv->CLI; the Phase-1 MCP tests should pass unchanged,
  and Phase 2 adds MCP==CLI payload-equality tests for tile calls plus the AC-6
  task-scenario proof.
- **Core ready for Phase 2:** `resolveTileCellScope(recipe, query)` (tile.ts) and
  `diffSurfacesRegion(a, b, rect)` (pixels.ts). `inspectTileCell` was refactored onto the
  resolver with no behavior change (all pre-existing inspect tests green).
