# Phase 2 — Explicit tilemap rendering — Verification Evidence

Track: `20261211-tilemap-authoring` (Tilemap Authoring and Auto-Tiling)
Phase: 2 of 3 — Explicit tilemap rendering
Tasks: P2.T1.1, P2.T1.2, P2.T2.1, P2.T2.2
Status: verified locally (`pnpm verify` pass; see below). Nothing committed —
the primary commits after independent re-verification.

## What was implemented (`src/core/compile.ts` only)

- Internal recursion guard only: `compileLayers(recipe, sourceLayers, options)`
  gains an internal `CompileLayersOptions { includeTilemap?, checkEmptyParts? }`
  (both default `true`). Exported `compileRecipe` / `compileRecipeFrames`
  signatures are unchanged. When `recipe.tilemap` is absent the bake is
  skipped entirely, so layers/owners/flattened are exactly as before —
  additive-only, proven by the untouched golden/fixture suite passing.
- Tile sprites are extracted ONCE per compile from the BASE drawn layers
  compiled WITHOUT the tilemap, before any tile layer exists:
  - When the layers being compiled ARE `recipe.layers` (reference equality),
    sprites come from that compile's freshly flattened drawn slots+owners.
  - For frame layers, `recipe.layers` is sub-compiled with
    `{ includeTilemap: false, checkEmptyParts: false }` and sprites are
    extracted from that — so the tile layer is identical/static for every
    frame, and tile-size errors are the same for frame 0 and later frames.
    `checkEmptyParts: false` on this internal sub-compile keeps a tile part
    that owns no pixels reporting as the tilemap `E_BAD_PARAM` below (not a
    misleading `E_EMPTY_PART` from the prototype pass).
- Strict-equality tile-size check (Phase 1 recorded choice) in
  `extractTileSprites`, per tileset part in tileset order: tight pixel
  bounds of that part's pixels in the base flattened owners must exist and
  satisfy `bounds.w === tileWidth && bounds.h === tileHeight` exactly — no
  clipping, no padding. Otherwise `PxError('E_BAD_PARAM', ...)` (existing
  code, no new codes) with messages:
  - `Tilemap tile part "<name>" owns no pixels in the base layers; expected
    a prototype of exactly <TW>x<TH>` (bounds null), or
  - `Tilemap tile part "<name>" has bounds <W>x<H> at (<x>, <y>), expected
    exactly <TW>x<TH>`.
  An undeclared tileset part (only reachable by bypassing normalize
  programmatically) throws the existing `E_PART_UNKNOWN` with `partHint`.
  Sprite = bounds-rect slot values where `owner === part index`, else
  `TRANSPARENT_SLOT`.
- `buildTilemapLayer` stamps a full-meta-size `SlotCanvas`: cell index `-1`
  leaves the canvas transparent (owner `UNOWNED`); otherwise the tile sprite
  is stamped at `(col*tileWidth, row*tileHeight)` with owner = canonical
  part index of `tileset[index]`, non-transparent sprite pixels only.
  Out-of-range cell indices (programmatic bypass) throw `E_BAD_PARAM`.
- The tile canvas is inserted as the FIRST `CompiledLayer` with id
  `'tilemap'` (bottom layer, beneath drawn layers); owners, part stats, and
  flattened slots are then recomputed over the full list via the existing
  `flattenOwners` / `partStats` / `flattenLayers` helpers, so drawn layers
  composite above the tilemap naturally. The existing `E_EMPTY_PART` check
  runs on the final owners after insertion (skipped only for the internal
  base sub-compile) and behaves identically for non-tilemap recipes.
- Auto form (P2 scope boundary): a small internal helper `explicitTiles`
  returns `tilemap.tiles` or throws `E_BAD_PARAM` — `Auto tilemaps need the
  auto-tiling resolver, which is not available yet` (hint: declare explicit
  `"tiles"` instead). This is the single site Phase 3 extends; the resolver
  is NOT implemented this phase.
- No `src/render/**` change was needed: PNG/GIF/APNG/HTML/sheet paths already
  consume compiled layers/flattened slots, and all tests below pass through
  them unmodified. No new CLI/MCP verbs. Frame/version/promote logic
  untouched.

## Files changed

- `src/core/compile.ts` (+208/−12) — `CompileLayersOptions`, `explicitTiles`,
  `tileOwnerBounds`, `extractTileSprites`, `buildTilemapLayer`; tile bake
  block in `compileLayers`.
- `test/render/tilemap.test.ts` — NEW test file, 10 tests (see below), in the
  Vitest `unit` project include (`test/render/**`).
- `conductor/tracks/20261211-tilemap-authoring/verification/phase-2.md` —
  this evidence file.

No existing test, golden, fixture, `test/art/scores.json`, or file outside
`src/core/**` + the new test file was changed (`git status`: only
`M src/core/compile.ts`, `?? test/render/tilemap.test.ts`, plus this evidence
file). Nothing was committed.

## Tests added (`test/render/tilemap.test.ts`, 10 tests)

Fixture: meta 16x16, 8x8 tiles, 2x2 grid, tileset `['grass', 'stone']`;
palette ramps `grass {t0:'#00aa00', t1:'#008800'}` (slots 0,1) and
`stone {t0:'#888888', t1:'#666666'}` (slots 2,3); grass/stone prototypes drawn
in the base layer (8x8 rects + accent pixels, stone also a `stone.t1` bottom
row), one untagged drawn pixel at (4,13) in `grass.t1` over the bottom-left
stamp; tiles `[[0,1],[1,-1]]`. Painted counts: grass 64, stone 127.

P2.T1.1 / P2.T1.2 — explicit baking:

- `stamps the tile layer beneath the drawn layers (golden grid)` — literal
  16-row expected grids for the tile layer and for flattened output: every
  non-empty cell stamped, the `-1` cell transparent where no drawn op covers
  it, the drawn (4,13) pixel proving drawn composites ABOVE the tilemap;
  owners at stamped cells equal the tileset part index; painted counts
  grass 64 / stone 127.
- `compiles byte-identical flattened slots and owners twice` — flattened
  slots, owners, and tile-layer slots/owners identical across two compiles.
- `rejects a tile prototype whose bounds are not the tile size` — 4x8 grass
  prototype vs 8x8 tiles throws `E_BAD_PARAM` naming `grass`, `8x8`, `4x8`.
- `rejects a tile part that owns no pixels in the base layers` — stone-only
  base layer throws `E_BAD_PARAM` naming `grass`.
- `rejects an auto tilemap until the resolver lands (Phase 3)` — auto-form
  compile throws `E_BAD_PARAM` containing `resolver` (interim error,
  documented by test).
- `leaves recipes without a tilemap unchanged` — layer ids are exactly
  `['base']` (no `'tilemap'` id) and output is the drawn-only result
  (additivity guard; the full golden suite passing is the stronger proof).

P2.T2.1 — frames + deterministic exports (version `'1.5'` recipe with a
declared second frame `{id: 'step', duration: 120}` differing only at (4,13),
`stone.t1`):

- `keeps the tile layer identical across frames while drawn pixels differ` —
  both frames have layers `['tilemap', 'base']`, tile slots+owners equal
  across frames, flattened (4,13) is 1 in frame 0 and 3 in frame 1.
- `packs a deterministic sheet with both frames side by side` — existing
  `renderSheet` (dynamic-imported as in `test/goldens/render.test.ts`):
  byte-identical PNG across two renders, 32x16, frames at
  `[0,0,0,16,16]` and `[1,16,0,16,16]`.
- `encodes deterministic GIF and APNG bytes with two 16x16 frames` — GIF
  `Buffer.equals` across renders, `GIF89a` header, local-parser
  `{width:16, height:16, frames:2}`; APNG deterministic, chunk-walker
  `{width:16, height:16, frames:2, fctl:2}`.

P2.T2.2 — HTML preview:

- `builds a deterministic HTML preview with both frames` — existing
  `buildPreviewHtml` path: identical string across two runs, contains
  `<img id="frame"`, `const FRAMES =`, `const DURATIONS = [100,120];`, and
  two `data:image/png;base64,` URIs.

Targeted run: `pnpm exec vitest run test/render/tilemap.test.ts` —
**10 passed (10)** (re-run after Biome formatting, see below).

## Verification result — `pnpm verify`

First run failed at lint only: Biome formatting in the new test file (7
reflows; the only other finding was the pre-existing warning below). Fixed
with a scoped `pnpm exec biome format --write test/render/tilemap.test.ts`,
targeted suite re-run green, then full verify re-run.

Final run: **PASS** — typecheck, typecheck:scripts, lint, test, build.
Verbatim summary of the passing run:

```
$ pnpm typecheck && pnpm typecheck:scripts && pnpm lint && pnpm test && pnpm build
$ tsc --noEmit
$ tsc -p tsconfig.scripts.json --noEmit
$ biome check .
Checked 244 files in 292ms. No fixes applied.
Found 1 warning.
$ vitest run
 Test Files  132 passed (132)
      Tests  1244 passed (1244)
$ tsc -p tsconfig.build.json
```

The single lint warning is pre-existing and untouched by this phase
(`test/recipe/version-1-2.test.ts:50` non-null assertion, same as Phase 1).

Benchmark note: the known environmental wall-clock flake
(`test/benchmarks/performance.test.ts`) did NOT occur in this run — all
1244 tests passed, including the benchmark and the 10 new tilemap tests. Had
it been the only failure it would be called out here as environmental per
the brief; it passed, so no exception is needed (the primary's Phase 1
re-run likewise isolated it as the sole failure on base-proven timing).

No networked/credentialed script paths were run; `pnpm verify` only.

## Deferred to Phase 3

- The auto tilemap resolver (neighbor-mask → tile-index via the `auto`
  table), wired at the `explicitTiles` site in `src/core/compile.ts`.
- The unmatched-mask error (a terrain cell whose computed mask has no table
  entry) — existing code TBD by Phase 3; this phase's compile of an auto
  tilemap throws the interim `E_BAD_PARAM` resolver error instead.
- CLI/MCP acceptance audits for the tile layer (Phase 3 plan items).

## Primary re-verification (orchestrator, after subagent report)

- Diff inspected: only `src/core/compile.ts` modified (+208/−12) plus the
  new test file and this evidence; no golden/fixture/scores touched; no
  `src/render/**` change. Bake is skipped entirely when `recipe.tilemap`
  is absent.
- Targeted suite re-run by primary: **10/10 passed**.
- `pnpm verify` re-run by primary: typecheck/typecheck:scripts/lint passed;
  **1242/1244 tests passed** — the 2 failures are environmental flakes under
  full-suite load, both passing in isolation immediately after (7/7):
  `test/benchmarks/performance.test.ts` wall-clock median (2056ms vs 1000ms;
  passes in subagent's full run and in isolation) and
  `test/smoke/mcp-stdio.test.ts` (EPERM deleting a temp workspace + 20s
  spawn timeout; untouched by this phase, passes in subagent's full run).
  Subagent's own full `pnpm verify`: **1244/1244 passed**, build clean.
