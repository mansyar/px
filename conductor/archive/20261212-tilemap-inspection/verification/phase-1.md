# Phase 1 Verification — Tile-Addressing Core + MCP

| Field | Value |
|---|---|
| Track | 20261212-tilemap-inspection — Tilemap-Aware Inspection |
| Phase | 1 — Tile-Addressing Core + MCP |
| Date | 2026-12-12 |
| Branch | feat/20261212-tilemap-inspection |
| Phase base | 69f2b225833f5eccd14fe82d7bb677f702b81f35 |
| Head | (appended at completion) |

## P1.T1 Inventory and pin — tile-addressing semantics

Recorded and committed BEFORE any Phase 1 implementation code (required order).
All citations are to the phase base `69f2b22`.

### A. AVI inspect envelope (existing, unchanged for non-tile queries)

- Core pixel types: `src/core/inspect/pixels.ts:62-68` `InspectedPixel`
  `{x,y,index:number|null,hex:string|null,rgba:[r,g,b,a]}` (index `-1` =
  transparent in a recipe surface, `null` for PNG; hex `null` iff alpha 0,
  also the convention in archive AVI phase-1 evidence).
- `src/core/inspect/pixels.ts:78-81` `InspectRegionResult {pixels, counts}`,
  counts `{pixels, transparent, painted}`, pixels row-major.
- No-clamp policy: `src/core/inspect/pixels.ts:11-15` ("ERROR, never a
  clamped result"); `validateRect` at `src/core/inspect/pixels.ts:187-206`
  throws `E_BAD_PARAM` `Region x,y,w,h is not inside the WxH canvas` for
  non-integer, `w<1`/`h<1`, `x<0`/`y<0`, or `x+w>width`/`y+h>height`.
  `src/cli/commands.ts:831-855` `parseRegionFlag` mirrors this: malformed
  shape / non-integer -> `E_USAGE`; out-of-bounds -> `E_BAD_PARAM`.
  `src/core/inspect/crop.ts` goes through the same `validateRect`.
- CLI payload: `src/cli/commands.ts:1056-1071` `runInspectPixels` returns
  `{source, canvas:{width,height}, rect:{x,y,w,h}, pixels, counts}` plus
  `warnings` only when non-empty. Source shapes:
  `src/cli/commands.ts:1000-1030` recipe `{kind:'recipe', file, frame,
  frame_id?}`; `src/cli/commands.ts:979-997` PNG `{kind:'png', path}`;
  exactly one of `--file`/`--png` else `E_USAGE`
  (`src/cli/commands.ts:963-976`). Default rect is the full canvas
  (`pixelRect`, `src/cli/commands.ts:1042-1053`).
- Envelope: `src/cli/envelope.ts:20-26` success `{v:1, ok:true, command,
  ...payload}`; `src/cli/envelope.ts:28-38` failure `{v:1, ok:false,
  error:{code,message,hint,...}}` with `command` when non-empty.
  `errorPayload` shape: `src/core/errors.ts:202-218`. Codes `E_USAGE`,
  `E_NO_SUCH_LAYER`, `E_BAD_PARAM` are declared at
  `src/core/errors.ts:8,19,26`.
- MCP today: `src/mcp/tools.ts:4-8` header (thin argv adapter over the CLI,
  "one implementation"); tool list `src/mcp/tools.ts:39-57` has 17 tools
  including `px_inspect_pixels`; its schema at `src/mcp/tools.ts:332-355`
  is `{file, png, frame, region, strict}` with `required: []`; its `argvFor`
  case at `src/mcp/tools.ts:702-709` pushes
  `inspect-pixels --file/--png --frame --region --strict`.
  `src/mcp/server.ts` only forwards `callTool` results.
- CLI parser has no tile flags and rejects unknown flags
  (`src/cli/args.ts` `VALUE_FLAGS` / `setValueFlag` -> `E_USAGE`). Phase 1
  must not touch `src/cli/**` (CLI mirror is Phase 2), so tile queries
  cannot ride `argvFor` -> `runCli` yet. Pinned plumbing: `callTool`
  special-cases `px_inspect_pixels` when tile params are present, building
  the recipe surface with core APIs (`parseRecipe`, `compileRecipeFrames`,
  `rasterizeSlots`) and returning the same success/failure envelope shapes
  via `errorPayload`. `argvFor` still emits the future flags
  (`--layer`, `--tile-col`, `--tile-row`, `--sub-rect`) for tile queries so
  Phase 2 only adds parser support; non-tile argv output is unchanged.
  `test/mcp/reachability.test.ts` requires every declared schema property
  to appear in a `MAPPINGS` row whose flag `argvFor` emits, so minimal
  rows for the new params are added there (recorded as a deviation).

### B. RM-9 resolver outputs (existing, reused)

- `src/core/tilemap.ts:21-30` neighbor bits NW=1, N=2, NE=4, W=8, E=16,
  SW=32, S=64, SE=128 (same-terrain, in-bounds only; out-of-bounds absent).
- `src/core/tilemap.ts:37-63` `resolveAutoTiles(tilemap): number[][]` —
  pure; `null` terrain -> `-1`; unmatched mask -> `E_BAD_PARAM` naming
  terrain, `(col,row)`, mask (`src/core/tilemap.ts:52-58`).
- `src/core/compile.ts:118-123` private `resolvedTiles`: explicit `tiles`
  verbatim, auto via `resolveAutoTiles`. Not exported.
- `src/core/compile.ts:226-253` `buildTilemapLayer` stamps cells with
  `tiles[row][col]`, skips `-1`, and returns layer id **`'tilemap'`**
  (`src/core/compile.ts:253`). The tilemap bakes as the bottom layer under
  every drawn layer and is identical in every frame
  (`src/core/compile.ts:421-451`); compiled `layers` begins with
  `'tilemap'` when a tilemap is present.
- Recipe shape: `src/core/recipe/types.ts:661-685` `TilemapBase`
  `{tileWidth,tileHeight,columns,rows,tileset:string[]}`,
  `ExplicitTilemap` (`tiles:number[][]`, `-1` empty), `AutoTilemap`
  (`terrain:(string|null)[][]`, `auto: Record<terrain, Record<maskString,
  tileIndex>>`); `src/core/recipe/types.ts:697` `Recipe.tilemap?` is a
  **single** `TilemapSpec` per recipe (schema 1.5+). A tile index is a
  position in `tileset`; `src/core/inspect/catalog.ts:57-65,122-137`
  already emits tileset entries with `tilemap: 0` (always the sole
  tilemap). Normalize validates coverage/dimensions/tileset and resolves
  auto tiles at parse time (`src/core/recipe/normalize.ts:1851-2120`).
- Rendering: tile parts are cut from the base drawn layers compiled
  without a tilemap (`src/core/compile.ts:421-445`, `extractTileSprites`
  requires tight bounds exactly `tileWidth`x`tileHeight`).
  Pixels returned for a tile query are therefore the **compositied
  rendered cell** from the flattened frame surface (drawn layers above the
  stamp may overpaint); identity is reported from tilemap resolution
  regardless of overpaint.

### C. Pinned MCP parameter shapes (px_inspect_pixels, additive)

New optional properties on the existing `px_inspect_pixels` schema. No new
MCP verb; tool count stays 17. Non-tile payloads are byte-unchanged.

| MCP param | Type | Meaning |
|---|---|---|
| `layer` | string | Layer reference. Only `'tilemap'` (the synthesized tilemap layer id) addresses tiles. Omitted = the recipe's sole tilemap layer. |
| `tile_col` | integer | Zero-based tile column. Present iff `tile_row` present. |
| `tile_row` | integer | Zero-based tile row. Present iff `tile_col` present. |
| `sub_rect` | string | Optional `"x,y,w,h"` in AVI region format, relative to the cell origin: x right, y down from the cell's top-left corner, integers, `w>=1`, `h>=1`, fully inside the cell. Default: full cell. |

Rules:

- Tile addressing is active iff `tile_col` and/or `tile_row` is present.
  Exactly one of them -> `E_USAGE` (incomplete addressing).
- `tile_col`/`tile_row` non-integer -> `E_BAD_PARAM`.
- `region` together with tile addressing -> `E_USAGE`
  ("pass either region or tile addressing, not both"). `sub_rect` without
  `tile_col`/`tile_row` is ignored only in the sense that it has no cell
  to scope to; pinned behavior: `E_USAGE` (sub_rect requires tile_col and
  tile_row). `layer` without tile addressing keeps today's behavior
  (the non-tile path does not consume `layer`; `argvFor` emits `--layer`
  only for tile queries in this phase).
- Malformed `sub_rect` string (not four integers) -> `E_USAGE`, mirroring
  `parseRegionFlag` shape errors (`src/cli/commands.ts:831-846`).
- Source rules unchanged: exactly one of `file`/`png` else `E_USAGE`
  (same messages as `src/cli/commands.ts:963-976`). With tile addressing,
  `png` -> `E_BAD_PARAM` (PNG error below), checked before any decode.
- Frame resolution replicates `frameSelector`
  (`src/cli/commands.ts:1999-2011`): exact id match wins, then canonical
  number = logical index, else id; unknown frame -> `E_USAGE`
  (`src/cli/commands.ts:1008-1013`).
- Future CLI flags (Phase 2, emitted by `argvFor` from Phase 1):
  `--layer`, `--tile-col`, `--tile-row`, `--sub-rect`.

### D. Pinned identity shapes (additive `tile` key in payload)

Success payload for a tile query:
`{source, canvas, tile, rect, pixels, counts[, warnings]}` — the existing
keys unchanged, `tile` inserted after `canvas`, `rect` is the canvas-space
rectangle actually inspected. Explicit tiles:

```json
{ "layer": "tilemap", "col": 1, "row": 0, "kind": "explicit",
  "index": 2, "source": "stone" }
```

Empty explicit cell (`tiles` value `-1`): `"index": -1, "source": null`.

Auto tiles:

```json
{ "layer": "tilemap", "col": 0, "row": 0, "kind": "auto",
  "index": 0, "source": "grass", "terrain": "grass", "mask": 0 }
```

Empty auto cell (`terrain` is `null`, resolved index `-1`):
`"index": -1, "source": null, "terrain": null, "mask": null`.

`source` is `tileset[index]` (the declared part name) for `index >= 0`,
else `null`. No identity is ever fabricated: source/terrain/mask come
only from the recipe grid and the shared RM-9 resolution.

### E. Multi-tilemap disambiguation rule

Schema 1.5 recipes admit exactly one tilemap per recipe
(`src/core/recipe/types.ts:697`), compiled as the single layer `'tilemap'`
(`src/core/compile.ts:253`); catalog tileset entries always carry
`tilemap: 0` (`src/core/inspect/catalog.ts:57-65`). Therefore:

- `layer` omitted: unambiguous — the sole tilemap layer.
- `layer: "tilemap"`: explicit reference to that sole tilemap layer.
- Any other declared layer id: the non-tilemap-layer error (F).
- Any undeclared layer id: the unknown-layer error (F).
- No `recipe.tilemap`: the no-tilemap error (F), for omitted or
  `"tilemap"` layer alike. A frame cannot lack a tilemap its recipe
  declares (the stamp is identical in every frame,
  `src/core/compile.ts:421-451`), so "frame without tilemap layer" is
  exactly this recipe-level case. If a future schema admits multiple
  tilemaps, an omitted `layer` over >1 tilemap must become an ambiguity
  error rather than silently picking one; that case cannot arise in 1.5.

### F. Pinned structured errors (all `E_*`, bounds named, never clamped)

| Case | Code | Message shape / rule |
|---|---|---|
| Cell outside grid (incl. negative col/row; empty `0`-cell grid) | `E_BAD_PARAM` | `Tile cell (col,row) is outside the WxH tilemap grid (col 0..W-1, row 0..H-1)`; for a 0-cell grid: `… the tilemap grid is empty (0x0); no cell is valid`. Never clamped. |
| Non-integer col/row | `E_BAD_PARAM` | `Tile col/row <value> is not an integer`. |
| Declared layer that is not the tilemap layer | `E_BAD_PARAM` | `Layer "<id>" is not a tilemap layer; tile addressing requires the "tilemap" layer`. |
| Unknown layer id | `E_NO_SUCH_LAYER` | Names the requested layer and the valid layers (declared ids plus `"tilemap"` when present). |
| Recipe has no tilemap (layer omitted or `"tilemap"`) | `E_BAD_PARAM` | `Recipe has no tilemap layer; tile addressing requires a recipe tilemap`. |
| PNG source with tile addressing | `E_BAD_PARAM` | `Tile addressing requires a recipe tilemap layer; a PNG has no tilemap`. Checked before decode. |
| Sub-cell rect partially/wholly outside the cell | `E_BAD_PARAM` | `Sub-cell rect x,y,w,h is not inside cell (col,row) of size TwxTh (x 0..Tw-1, y 0..Th-1, x+w <= Tw, y+h <= Th)`. Partially-outside is an error, never clamped (same never-clamp policy as `src/core/inspect/pixels.ts:11-15`). |
| `region` + tile addressing; `tile_col` xor `tile_row`; `sub_rect` without a cell | `E_USAGE` | Usage-shape errors, mirroring `src/cli/commands.ts:831-846,963-976`. |
| Malformed `sub_rect` string | `E_USAGE` | `sub_rect is not x,y,w,h: "<value>"` / non-integer variant, mirroring `parseRegionFlag`. |

Layer resolution order (pinned): (1) `layer` present and not
`"tilemap"`: declared -> non-tilemap error; undeclared ->
`E_NO_SUCH_LAYER`. (2) `layer` omitted or `"tilemap"` but recipe has no
tilemap -> no-tilemap error. (3) Cell bounds, then sub-rect bounds.

### G. Resolver-exposure verdict (P1.T1.2, NFR-3: additive only if proven missing)

**Verdict: identity is only partially exposed; one additive exposure is
required and justified.**

- Tile **index** is exposed: `resolveAutoTiles`
  (`src/core/tilemap.ts:37-63`) returns the resolved grid for auto
  tilemaps, and explicit grids are the recipe `tiles` verbatim
  (`src/core/compile.ts:118-123`). The core tile query reuses these exact
  structures; no resolver semantics are re-implemented.
- **Terrain** per cell is exposed: `AutoTilemap.terrain[row][col]`
  (`src/core/recipe/types.ts:679-683`).
- **Neighbor mask** per cell is NOT exposed by any exported function:
  `resolveAutoTiles` computes `mask` in a local variable
  (`src/core/tilemap.ts:44-49`) and returns only indices. A `mask` search
  over `src/core/` at base `69f2b22` finds the computation only inside
  `resolveAutoTiles` (all other hits are part-mask/harmonize concepts or
  normalize-time validation messages in
  `src/core/recipe/normalize.ts:2028-2116`, which do not return a mask).
  Fabricating the mask in the inspect layer would duplicate RM-9
  semantics and risk divergence (NFR-3).
- `resolvedTiles` in `src/core/compile.ts:118-123` is private and returns
  only the index grid.

Pinned additive exposure (only change to shipped resolver code):
refactor `src/core/tilemap.ts` so the existing mask computation is a
shared internal helper, and export one additive function
`resolveAutoTileCell(tilemap, col, row): {index, terrain, mask}` that
returns the same unmatched-mask `E_BAD_PARAM` (same terrain/cell/mask
message, `src/core/tilemap.ts:52-58`) for a single cell. `resolveAutoTiles`
behavior, messages, and outputs are byte-identical for all existing
callers (normalize, compile). No other resolver change.

### H. Pinned core API shape

New core module `src/core/inspect/tile.ts`:

- `TileCellQuery { layer?: string; col: number; row: number;
  subRect?: PixelRect }` — `subRect` relative to the cell origin.
- `TileIdentity` discriminated union matching section D exactly:
  explicit `{layer:'tilemap', col, row, kind:'explicit', index, source}`
  and auto `{…, kind:'auto', index, source, terrain, mask}` with
  `source: string|null`, `terrain: string|null`, `mask: number|null`.
- `inspectTileCell(recipe, surface, query): TileInspectResult` where the
  result is `InspectRegionResult & {tile: TileIdentity, rect: PixelRect}`
  (`rect` canvas-space). Errors per section F. Pixels come from the
  supplied surface via the existing `inspectRegion`/`validateRect` path
  (`src/core/inspect/pixels.ts:187-230`), so the never-clamp policy and
  row-major pixel shape are inherited unchanged.

## P1.T1 status

Done. Inventory above is the pin for P1.T2/P1.T3; implementation follows
in later commits. (Completion sections appended below at phase end.)

---

# Phase 1 execution report

- Track: 20261212-tilemap-inspection — Tilemap-Aware Inspection
- Phase: 1 — Tile-Addressing Core + MCP
- Date: 2026-12-12
- Branch: feat/20261212-tilemap-inspection
- Base: 69f2b225833f5eccd14fe82d7bb677f702b81f35
- Head (implementation): 07d30d6 (core 050fc16, then MCP+tests 07d30d6;
  inventory pin committed first as 755899e, before any implementation code)
- Result: verified

## What landed

- `src/core/tilemap.ts` — shared `neighborMask`/`tileForCell` helpers;
  exported `resolveAutoTileCell` (section G). `resolveAutoTiles` behavior
  byte-identical.
- `src/core/inspect/tile.ts` — `inspectTileCell` + `TileIdentity` shapes
  exactly as pinned in sections D/H; layer resolution, cell/sub-rect
  validation, and all structured errors per section F; pixels via the
  existing `inspectRegion` never-clamp path.
- `src/mcp/tools.ts` — `px_inspect_pixels` gains `layer`, `tile_col`,
  `tile_row`, `sub_rect`; tile queries run the shared core in-process and
  return the identical envelope shape (`{v, ok, command:'inspect-pixels',
  …}` / failure `errorPayload`); `argvFor` already emits the future CLI
  flags (`--layer/--tile-col/--tile-row/--sub-rect`) for Phase 2. Non-tile
  queries still flow through `argvFor` → `runCli` unchanged. Tool count
  stays 17; no new MCP verb; no `src/cli/**` changes; no new dependencies.
- Tests: `test/unit/inspect-tile.test.ts` (12),
  `test/mcp/inspect-pixels.test.ts` tile describe (5 new),
  `test/integration/inspect-tile.test.ts` (2),
  `test/mcp/reachability.test.ts` MAPPINGS rows for the four new params.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---:|---|
| targeted tests | `pnpm exec vitest run test/unit/inspect-tile.test.ts` | 0 | 12 passed (after one fixture-mask fix: stone auto table needed mask `4`) |
| targeted tests | `pnpm exec vitest run test/unit/inspect-tile.test.ts test/mcp/inspect-pixels.test.ts test/mcp/reachability.test.ts test/integration/inspect-tile.test.ts test/integration/inspect-pixels.test.ts` | 0 | 5 files, 48 tests passed |
| full verify (1st) | `pnpm verify` | 1 | typecheck suites passed; `biome check .` failed on format/import-order in the new files only (9 errors) plus 1 pre-existing warning (`test/recipe/version-1-2.test.ts` non-null assertion, untouched) |
| lint fix | `pnpm exec biome check --write <touched files>` | 0 | 6 files fixed |
| full verify (2nd) | `pnpm verify` | 0 | typecheck + typecheck:scripts + lint (same 1 pre-existing warning) + tests (150 files, 1384 passed) + build |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-1 | Explicit tile cell → source identity + pixels over MCP | unit explicit describe; MCP AC-1 test (`tile` explicit stone, 64 painted pixels) | pass |
| AC-2 | Auto tile cell → terrain + mask variant identity + pixels | unit auto describe (`mask: 32`, empty-cell nulls, resolver parity vs `resolveAutoTiles`); MCP AC-2 test | pass |
| AC-3 | Sub-cell rect narrows read; partial rect is an error, never clamped | unit AC-3 tests; MCP AC-3 + error-table partial-rect case | pass |
| AC-4 | Structured errors: OOB, non-tilemap layer, unknown layer, PNG addressing, no-tilemap frame | unit error describe (bounds named `col 0..1`/`row 0..1`, `E_NO_SUCH_LAYER`, empty grid); MCP error table (PNG `E_BAD_PARAM`, half-pair/sub_rect-alone/region-conflict `E_USAGE`) | pass |

Constraints held: non-tile payloads unchanged (existing parity tests green,
plus explicit no-`tile`-key assertion); goldens and `test/art/scores.json`
untouched (`git status` shows only the touched paths below); deterministic,
read-only, offline, no new dependencies.

## Deviations

- `test/mcp/inspect-pixels.test.ts` — declared in the brief (MCP-level cases
  must live with the existing MCP inspect tests); changes confined to the
  appended tile describe.
- `test/mcp/reachability.test.ts` — added four MAPPINGS rows for `layer`,
  `tile-col`, `tile-row`, `sub-rect`. Required: the exhaustive reachability
  test fails any declared schema property with no mapping, and the new
  params must be declared. Minimal rows only (section: the flag→argv
  assertion loop iterates current CLI flags, so Phase-2 flags are covered
  by the schema/mapping direction until the CLI lands them).

## Notes

- Phase 2 (CLI mirror) only needs to grow `--layer/--tile-col/--tile-row/
  --sub-rect` parsing in `src/cli/**` and route to the same core: `argvFor`
  already emits those flags and the MCP payload/error shapes are pinned
  here, so MCP≡CLI parity tests can be added there unchanged.
- The one lint warning (`test/recipe/version-1-2.test.ts:50` non-null
  assertion) pre-dates this phase and is in an untouched file.

## Primary verification

Verified independently by the primary agent on 2026-12-12:

- Deterministic guard: `ok: true`, working tree clean, no state/secret
  violations, `can_squash: true`, no unreported commits. Files flagged
  outside plan touches reduce to the accepted deviations above
  (`src/core/**` is in touches; the guard's touch-glob parse splits on a
  trailing annotation) plus the two declared `test/mcp/**` deviations,
  accepted as the smallest necessary changes.
- Commit order confirmed: inventory pin `755899e` touches only this
  evidence file and precedes all implementation commits.
- Own run: `pnpm verify` — exit 0 (typecheck, typecheck:scripts, lint with
  the same single pre-existing warning in an untouched file, 150 test
  files / 1384 tests passed, build).
- AC-1..AC-4 evidence and pinned shapes (sections C–H) reviewed against
  the diff; non-tile payloads, goldens, and `test/art/scores.json`
  unchanged; tool count stays 17.
