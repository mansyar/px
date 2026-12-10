# Phase 1 — Recipe v1.5 schema + normalize — Verification Evidence

Track: `20261211-tilemap-authoring` (Tilemap Authoring and Auto-Tiling)
Phase: 1 of 3 — Recipe v1.5 schema + normalize
Tasks: P1.T1.1, P1.T1.2, P1.T2.1, P1.T2.2, P1.T3.1, P1.T3.2
Status: verified locally (`pnpm verify` pass; see below). Nothing committed —
the primary commits after independent re-verification.

## Recorded design choices (verbatim from the approved brief)

NEIGHBOR-MASK ENCODING: 8-neighborhood same-terrain blob; bit weights
NW=1, N=2, NE=4, W=8, E=16, SW=32, S=64, SE=128; a neighbor bit is set iff
in-bounds neighbor terrain === cell terrain; out-of-bounds counts as absent
(bit clear).

TILE-SIZE MISMATCH CHOICE: normalize enforces declared tile size/grid vs
canvas dims exactly (above) and tileset part existence. The rendered-size
equality check (each tileset part's compiled pixel bounds must exactly equal
tile size) is a COMPILE-time strict-equality error landing in Phase 2 —
bounds are only known post-compile, following the repo part-size idiom
(E_EMPTY_PART in compile.ts is compile-time). No clipping/padding. Phase 1
implements the normalize half + records this choice.

## What was implemented

- Additive recipe v1.5 only. `'1.5'` added to `RecipeVersion` and
  `ACCEPTED_VERSIONS`; `LATEST_RECIPE_VERSION` unchanged (`'1.1'`).
  Pre-1.5 recipes are untouched and render byte-identically (the full
  existing suite, including goldens, passes unmodified).
- `Recipe` gains optional `tilemap?: TilemapSpec`, with
  `TilemapBase {tileWidth, tileHeight, columns, rows, tileset}`,
  `ExplicitTilemap` (`tiles: number[][]`), `AutoTilemap`
  (`terrain: (string|null)[][]`, `auto: Record<string, Record<string, number>>`),
  and `TilemapSpec = ExplicitTilemap | AutoTilemap` (camelCase in TS;
  snake_case `tile_width`/`tile_height` in raw JSON).
- `normalizeTilemap` runs from `normalizeRecipe` after parts/anchors are known
  and before layers. It enforces: version rank >= 1.5 when a tilemap is
  present; integer dims >= 1; `columns * tile_width === meta.width` and
  `rows * tile_height === meta.height`; non-empty, duplicate-free `tileset`
  naming declared parts only; the explicit/auto XOR; explicit grid shape and
  tile indices in `-1 .. tileset.length - 1`; auto terrain grid shape,
  non-empty terrain ids, mask keys as decimal integers 0..255 with no numeric
  duplicates (`"255"` vs `"0255"` collide), table tile indices in range, and
  grid-terrain/table-terrain bijection (every used terrain has an auto entry;
  every auto entry is used).
- Error codes reuse existing codes only (no new codes): `E_BAD_VERSION` for
  the <1.5 gate (message names 1.5, mirroring the 1.4 frames gate),
  `E_BAD_META` for tilemap shape errors (mirroring `normalizeFrames`),
  `E_PART_UNKNOWN` for an undeclared tileset part, `E_BAD_PARAM` for
  out-of-range numbers (dims, tile indices, mask keys, table indices,
  empty-string terrain).
- Canonical serialization writes `tilemap` only when present, key order
  `version, meta, design?, palette, parts?, anchors?, tilemap?, layers,
  frames?`; inside tilemap: `tile_width, tile_height, columns, rows, tileset`,
  then `tiles` or (`terrain`, `auto`). The auto table is canonicalized with
  terrain keys sorted ascending and mask keys numeric ascending rendered as
  plain decimal strings (no leading zeros). `'tilemap'` added to `RECIPE_KEYS`.
- Pre-coding grep of `test/` for any assertion rejecting version `'1.5'` or
  counting accepted versions found none (only unrelated numeric `1.5` uses),
  so no existing test needed editing and no blocker arose.

## Files changed

- `src/core/recipe/types.ts` — `'1.5'` version; `TilemapBase`,
  `ExplicitTilemap`, `AutoTilemap`, `TilemapSpec`; `Recipe.tilemap?`.
- `src/core/recipe/normalize.ts` — `RECIPE_KEYS` + `tilemap`; `TILEMAP_KEYS`;
  `normalizeTilemap`; 1.5 version gate (`versionRank` case `'1.5'` -> 5);
  tilemap normalized after anchors, before layers.
- `src/core/recipe/serialize.ts` — `canonicalTilemap`; `tilemap` written
  between `anchors` and `layers` only when present.
- `test/recipe/tilemap.test.ts` — NEW test file (16 tests; see below).
- `conductor/tracks/20261211-tilemap-authoring/verification/phase-1.md` —
  this evidence file.

No existing test, golden, fixture, `test/art/scores.json`, CLI/MCP verb, or
schema outside `src/core/recipe/**` was changed. Nothing was committed.

## Tests added (`test/recipe/tilemap.test.ts`, 16 tests)

Acceptance / round-trip:

- accepts a plain 1.5 recipe without a tilemap (additive; serialized form has
  no `tilemap` key).
- accepts a v1.5 explicit tilemap; normalized camelCase dims, tileset and
  `tiles` (including a `-1` empty cell) match the authored grid.
- explicit tilemap canonical round-trip is byte-identical on the second
  read-write cycle, sits between `anchors` and `layers`, and keeps inner key
  order `tile_width, tile_height, columns, rows, tileset, tiles`.
- accepts a v1.5 auto tilemap; normalized `terrain`/`auto` match, with auto
  terrain keys sorted ascending and mask keys numeric ascending.
- auto tilemap canonical round-trip is byte-identical on the second
  read-write cycle; `terrain` precedes `auto`; terrain keys sorted; mask
  keys in numeric (not lexicographic) order (`0` < `16` < `255`).
- rejects a tilemap at 1.4 and at 1.1 (both modes) with `E_BAD_VERSION`
  naming 1.5.

Explicit rejection (`E_BAD_PARAM` / `E_BAD_META` / `E_PART_UNKNOWN` as
implemented): tile index `>= tileset length`; index `< -1`; wrong row count;
wrong row length; `columns = 0`; `columns * tile_width !== meta.width`
(and the rows analogue); unknown tileset part; duplicate tileset part;
empty tileset.

Auto rejection: `tiles` + `terrain`/`auto` both present; neither mode;
`terrain` without `auto`; `auto` without `terrain`; mask `"-1"`, `"256"`,
`"abc"`; numeric-duplicate masks `"255"` + `"0255"`; table tile index out of
range (too large and negative); grid terrain missing from the table; table
terrain unused by the grid; empty-string terrain id in the grid.

Run note: `test/recipe/**` is outside every Vitest project include in
`vitest.config.ts` (the same intentional arrangement as
`version-1-2/1-3/1-4.test.ts`), so `pnpm verify` does not execute this file.
It was run directly with a temporary Vitest config kept outside the repo
(`%TEMP%\opencode\vitest.tilemap.config.ts`, plain-object config including
only this file): **16 passed (16)**.

## Verification result — `pnpm verify`

First run failed at lint only (Biome formatting/import-order and
`Object.prototype.hasOwnProperty` suggestions in the new code); fixed with a
scoped `pnpm exec biome check --write` on the touched files, then re-ran.

Final run: **PASS** — typecheck, typecheck:scripts, lint (one pre-existing
warning in `test/recipe/version-1-2.test.ts:50` non-null assertion, untouched
by this phase), test (131 files, 1234 tests passed), build. Verbatim lint
warning from the passing run:

```
test\recipe\version-1-2.test.ts:50:7 lint/style/noNonNullAssertion ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  ! Forbidden non-null assertion.
```

No failures remain. No networked/credentialed script paths were run.

## Deferred to Phase 2 / Phase 3

- Phase 2: the compile-time rendered-size strict-equality check (each
  tileset part's compiled pixel bounds must exactly equal the declared tile
  size; no clipping/padding) and tilemap compile/render integration.
- Phase 3 (plan P3.T1/P3.T2): the auto resolver and the unmatched-mask error.
  Phase 1 validates the `auto` table's SHAPE only (mask-key form/range,
  numeric-duplicate detection, tile-index range, grid/table terrain
  bijection). Unmatched-mask RESOLUTION does not exist yet and is not faked:
  a terrain cell whose neighbor mask has no table entry currently parses
  fine and will only fail when the Phase 3 resolver lands.

## Primary re-verification (orchestrator, after subagent report)

- Diff inspected: only `src/core/recipe/{types,normalize,serialize}.ts`
  modified; new `test/recipe/tilemap.test.ts`; no golden, fixture, or
  `test/art/scores.json` touched; no existing test edited.
- Tilemap suite re-run independently (temp Vitest config outside repo):
  **16/16 passed**. Note `test/recipe/**` is excluded from every project in
  `vitest.config.ts` (pre-existing); that directory also carries 4
  pre-existing failures in `version-1-2`/`version-1-4` (region-fit and
  per-frame lint findings) unrelated to this phase, so the suite stays
  out of `pnpm verify` by existing design. Phase 2/3 tests must live in
  included directories so verify actually executes them.
- `pnpm verify` re-run by primary: typecheck, typecheck:scripts, lint
  passed; tests **1233/1234 passed** — the sole failure is the wall-clock
  benchmark `test/benchmarks/performance.test.ts` (median 1097ms vs 1000ms
  budget). Proven environmental/pre-existing: with Phase 1 changes stashed,
  base code fails the same benchmark worse (median 2392ms); the subagent's
  verify run passed it (1234/1234). `pnpm build` re-run separately: pass.
