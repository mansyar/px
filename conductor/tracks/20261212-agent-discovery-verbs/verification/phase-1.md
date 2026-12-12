# Phase 1 — Catalog Core + MCP Verb

- Track: 20261212-agent-discovery-verbs — Agent Discovery Verbs
- Phase: 1 — Catalog Core + MCP Verb (P1.T1, P1.T2, P1.T3)
- Date: 2026-12-12
- Branch: feat/20261212-agent-discovery-verbs
- Base commit: b2429335292179f6698211d6c4c6a4579b79192e
- Head commit: b7a8cf7 (code head; this evidence file is committed on top as the final phase commit)
- Result: verified

## P1.T1 — Declaration inventory + semantics pinning (written before implementation)

All sources are traced to the normalized `Recipe` produced by `parseRecipe`
(`src/core/recipe/parse.ts` → `normalizeRecipe` in
`src/core/recipe/normalize.ts`). Catalog kinds are recipe-scoped declarations;
there are no global registries.

### Kind `parts` — source inventory

- Source: `Recipe.parts?: Parts` (`src/core/recipe/types.ts:694`), folded to
  `{}` when absent by `recipeParts(recipe)` (`types.ts:704-706`).
- Per-part declared fields, `Part` (`types.ts:162-167`):
  - `material: string` — names a palette family (required, `normalizePart`
    `normalize.ts:245-252`).
  - `gloss: GlossProfile` — `'matte' | 'metal' | 'gem' | 'cloth'`
    (`types.ts:124`); normalize defaults to `'matte'` (`glossParam`,
    `normalize.ts:326`).
  - `z: number` — integer, normalize defaults to `0` (`normalize.ts:254-268`).
  - `facing?: Facing` — `FacingName` (`'front'|'back'|'left'|'right'|'top'|'bottom'`,
    `types.ts:129`) or a unit-vector `[x, y, z]` (`Facing`, `types.ts:153`);
    normalize spreads the key only when declared (`normalize.ts:269`).
- Pinned catalog entry: `{ name, material, gloss, z, facing? }` — `name` is the
  `Parts` record key; `facing` key omitted when undeclared (mirrors the
  normalize/compiled spread convention).
- Excluded as render-derived (belongs to `px_inspect`, not catalog):
  `painted`, `bounds`, `tones`, `values`, `slot_count` — see
  `CompiledPart`/`partDetails` (`src/core/parts.ts`, `src/cli/commands.ts:908-917`).

### Kind `materials` — source inventory

- Source: `Recipe.palette: Palette` (`types.ts:692`) =
  `Record<string, PaletteFamily>`; families are a ramp `{ramp}`, a flat
  `{colors}`, or a `derive` block `{base, stops?}`. Normalization
  (`normalizeFamily`, `src/core/palette.ts:100-227`) expands `derive` into a
  tone ramp (`t0..t(n-1)`, `deriveRamp` `palette.ts:298-330`) and resolves
  role→tone references, so a normalized palette holds only ramp/flat families.
- Authoritative enumeration: `buildSlotTable(palette)` (`palette.ts:245-284`)
  returns `familyNames` (record keys, `.sort()`ed) and `families:
  FamilySlots[] { name, letter, slots, kind: 'ramp' | 'flat' }`
  (`palette.ts:229-235`).
- Ramp-role availability: `buildSlotRoles(slots).roleSlots[familyIndex]`
  (`palette.ts:448-494`) — explicit role slots win; a tones-only ramp derives
  `highlight = t0`, `base = t(floor((n-1)/2))`, `shadow = t(n-1)`; flat
  families get `{}`.
- Pinned catalog entry: `{ name, kind, slots, roles }` where
  - `name` = family name (palette record key),
  - `kind` = `FamilySlots.kind` (`'derive'` never appears post-normalize),
  - `slots` = `FamilySlots.slots` verbatim (paintable identifiers, e.g.
    `steel.base`, `leaf.0`, `wood.t0`),
  - `roles` = the subset of `RAMP_ROLES = ['outline', 'shadow', 'base',
    'highlight']` (`types.ts:11`, canonical declaration order) present in
    that family's `roleSlots`; flat families → `[]` (FR-3: "family names plus
    ramp-role availability").
- Excluded: `letter` (inspect legend display code assigned by family index in
  `buildSlotTable` — not a declaration), hex/RGBA values (color evidence is
  `px_inspect`/lint territory; catalog returns identifiers + availability).

### Kind `tilesets` — source inventory

- Source: `Recipe.tilemap?: TilemapSpec` (`types.ts:697`) — the engine holds
  at most ONE tilemap per recipe. Shared fields `TilemapBase`
  (`types.ts:661-667`): `tileWidth`, `tileHeight`, `columns`, `rows`,
  `tileset: string[]`. Raw JSON key names are `tile_width` / `tile_height`
  (normalize `TILEMAP_KEYS` `normalize.ts:95`; canonical writer
  `serialize.ts:322-323`). `tileset` names declared parts (validated);
  a tile index is a position in this array (`types.ts:660` doc).
- Pinned entry identity: one entry per `tileset` member —
  `{ name, tilemap, index, tile_width, tile_height, columns, rows }` where
  `name = tileset[index]`, `index` = position in `tileset` (the tile index
  used in `tiles` grids), `tilemap = 0` (index of the recipe's sole tilemap;
  keeps the identity scheme deterministic and extensible), and the tile
  fields echo `TilemapBase` in snake_case, mirroring the raw JSON keys.
- Deviation from the brief's "one entry per tilemap" wording, pinned here from
  source truth: a tilemap carries no name/id field and the engine holds at
  most one, so a per-tilemap entry would have no `name` to sort/filter by and
  could not satisfy AC-1 ("returns exactly the declared names"). Per-member
  entries are the only name-bearing shape. Absent tilemap → `[]`.
- Excluded: `tiles` / `terrain` / `auto` cell grids (cell data, not catalog
  identifiers).

### Overlap audit vs `px_inspect` (FR-3 complement, not duplicate)

`runInspect` (`src/cli/commands.ts:856-923`) requires a full `compileRecipe`
render. Its payload: `file`, `canvas`, `regions[] {…region, matrix}`,
`legend` (used-slot → ASCII code), `summary? {canvas, bounds, pixel_count}`,
`layers[] {id, painted}`, `deviations?`, `parts?` (only when
`compiled.parts.length > 0`), `warnings?`.

- Overlap: declared part fields (`material/gloss/z/facing`) appear inside
  `inspect.parts`, but only alongside render-derived `painted/bounds/tones/
  values/slot_count`, only when parts exist, and only after a compile.
- `px_inspect` enumerates NO palette families (its `legend` covers used slots,
  not family names or ramp roles) and NO tilesets (the tilemap never appears).
- Catalog therefore complements it: declaration-only (no compile/render),
  always-present `entries` key (empty list is valid), covering `materials`
  and `tilesets` kinds inspect lacks, excluding every render-derived stat.
  The only shared shapes are the envelope and the omit-when-absent optional
  key convention.

### Pinned filter semantics (FR-4)

- Optional `filter` on `px_catalog` / `--filter` on the CLI verb.
- Absent/`undefined` → full list.
- Present → case-sensitive substring containment on the entry `name` only
  (`name.includes(filter)`); no other field is matched; no trimming/casing.
- Empty string `''` matches every name (plain substring semantics) → full list.
- No match → `entries: []` inside an `ok` envelope; never an error.

### Pinned ordering

Code-unit lexicographic ascending by `name` (the `.sort()` default used by
`partNames()` in `src/core/parts.ts` and `buildSlotTable` family names).
Ties broken by `tilemap` index ascending, then tileset `index` ascending.
Part/material names are unique record keys; the tie-break is load-bearing
only for the (currently singleton) tilesets identity scheme.

### Pinned error codes (FR-5)

Envelope shape is the existing `{v:1, ok:false, error:{code, message, hint}}`
(`src/cli/envelope.ts`); MCP forwards it verbatim with `isError: true`.

- Unknown kind (present but not `parts|materials|tilesets`): core throws
  `PxError('E_BAD_PARAM', 'Unknown catalog kind "<kind>"', 'Kind is one of
  parts, materials, tilesets.')`. Rationale: `E_BAD_PARAM` is the standing
  code for generic caller-param validation (e.g. `validateRect` in
  `src/core/inspect/pixels.ts`); dedicated enum codes
  (`E_SUBJECT_UNKNOWN`, `E_PROFILE_UNKNOWN`) exist for recipe/brief
  vocabularies, but catalog `kind` is a verb parameter — the brief directs
  reusing the fitting existing code rather than inventing a divergent shape.
- Missing kind at the CLI layer (MCP omits the flag when the param is absent;
  the MCP client schema marks it required but direct `callTool` bypasses SDK
  validation, so the CLI guard is load-bearing): `E_USAGE` `Missing --kind`,
  mirroring `requireFile`.
- Missing recipe file: `E_FILE_NOT_FOUND` via `readSource`
  (`commands.ts:131-137`).
- Unreadable/unparseable recipe: existing `parseRecipe` errors propagate
  unchanged (e.g. `E_PARSE`).
- Empty declarations (no parts, empty palette families list, no tilemap):
  `ok` envelope with `entries: []` — never an error.

### Pinned success payload + core API

- Core module `src/core/inspect/catalog.ts` (pure, sibling style of
  `pixels.ts`/`crop.ts`): exports `CATALOG_KINDS`, `CatalogKind`,
  `PartCatalogEntry`, `MaterialCatalogEntry`, `TilesetCatalogEntry`,
  `CatalogEntry`, and
  `catalogEntries(recipe, slots, kind, filter?): CatalogEntry[]`.
  Runtime-validates `kind` (throws `E_BAD_PARAM` above) because MCP/CLI
  callers pass untyped strings.
- CLI success payload (spread top-level by `successEnvelope`):
  `{ file, kind, entries }`, plus `filter` only when a filter param was
  present (including `''`), plus `warnings` only when parse warnings exist —
  the standing omit-when-absent sibling convention. `entries` is always
  present, even when empty.
- MCP: `px_catalog` is a thin adapter (header contract in
  `src/mcp/tools.ts:1-11`): `argvFor` maps `file/kind/filter` to
  `catalog --file … --kind … [--filter …]`, `strict` forwards as the shared
  `--strict` tail. Tool count 16 → 17.

## Implementation record

- `5a47803 feat(catalog): add core catalog enumeration` — new pure core
  module `src/core/inspect/catalog.ts` (`CATALOG_KINDS`, `catalogEntries`)
  implementing the pinned per-kind shapes, ordering, and filter semantics;
  `test/unit/catalog.test.ts` locks them (declared fields only, no
  render-derived data; read-only; byte-identical repeat calls).
- `3691218 feat(catalog): wire catalog CLI verb` — minimal CLI surface:
  `catalog` in `COMMANDS`, `--kind`/`--filter` value flags
  (`src/cli/args.ts`), `runCatalog` reusing `requireFile`/`readSource`
  (`src/cli/commands.ts`), help + dispatch (`src/cli/main.ts`).
- `b7a8cf7 feat(mcp): register px_catalog verb` — `px_catalog` in
  `MCP_TOOLS`/`TOOL_DEFINITIONS`/`argvFor` (`src/mcp/tools.ts`, kind enum
  sourced from `CATALOG_KINDS`); `test/mcp/catalog.test.ts` end-to-end via
  `callTool`; tool-count/help enumerations updated 16 → 17 in
  `test/mcp/parity.test.ts`, `test/mcp/reachability.test.ts` (plus four
  `MAPPINGS` rows), `test/smoke/mcp-stdio.test.ts`, and
  `test/mcp/anchor.test.ts`.
- Biome formatting (`biome check --write` on touched files only) fixed
  3 files before the final verification run.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| test-first (red) | `pnpm exec vitest run test/unit/catalog.test.ts test/mcp/catalog.test.ts` | 1 | 13 failed \| 1 passed — expected failures pre-implementation |
| unit+mcp (fix loop) | same | 1 | 4 failed \| 20 passed — `roles.get is not a function`; fixed to use `buildSlotRoles` `roleSlots[familyIndex]` |
| unit+mcp | same | 0 | 24 passed |
| affected suites | `pnpm exec vitest run test/mcp/catalog.test.ts test/mcp/reachability.test.ts test/mcp/parity.test.ts test/mcp/anchor.test.ts test/unit/catalog.test.ts` | 0 | 55 passed |
| verify (1st) | `pnpm verify` | 1 | Lint formatting errors in the new test files (4 errors) |
| format | `pnpm exec biome check --write <touched files>` | 0 | Fixed 3 files |
| verify (final) | `pnpm verify` | 0 | typecheck + typecheck:scripts + lint clean (1 pre-existing warning in `test/recipe/version-1-2.test.ts:50`, not introduced here) + 1353 tests passed + build |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-1 | Fixture with ≥2 parts, ≥2 materials, ≥1 tilemap returns declared names + inventoried metadata | `test/unit/catalog.test.ts`, `test/mcp/catalog.test.ts` (steel/leaf/leather/wood families, blade/grip/bark parts, tileset members bark/blade) | pass |
| AC-3 | Filter semantics: absent = full list, name substring, no-match = empty ok list | unit + MCP catalog tests (case-sensitive substring, `''` = full list with filter echoed, no-match `entries: []`) | pass |
| AC-4 | Unknown kind / missing / unreadable recipe → structured `E_*` envelope | unit tests (`E_BAD_PARAM`) and MCP tests (`E_USAGE` missing kind, `E_FILE_NOT_FOUND`, `E_PARSE`) | pass |

## Evidence paths

- This file: `conductor/tracks/20261212-agent-discovery-verbs/verification/phase-1.md`

## Deviations

- `src/cli/args.ts`, `src/cli/commands.ts`, `src/cli/main.ts` are outside
  the Phase 1 Touches (`src/core/inspect/**`, `src/mcp/**`, `test/**`).
  A minimal `catalog` CLI verb was wired anyway because MCP tools in this
  codebase are thin CLI adapters (`callTool` runs the CLI in-process;
  see the header contract in `src/mcp/tools.ts`) — there is no direct-core
  MCP path to register against. Same deviation shape as AVI Phase 1.
  Scope kept minimal: command registration, `--kind`/`--filter` flags,
  `runCatalog`, help/dispatch lines. The Phase 2 CLI mirror owns any
  further CLI polish.
- Tilesets identity: the brief suggested "one entry per tilemap", but the
  engine's `Recipe.tilemap` is a single optional tilemap, so that shape
  would emit at most one entry and lose the declared tileset names. Pinned
  instead (see P1.T1 above): one entry per tileset member with the
  `tilemap` discriminator retained for future-proofing.

## Notes

- Additive only: no existing verb, payload, golden, or
  `test/art/scores.json` was changed (`git status` at close-out shows only
  the files listed in the Implementation record). Tool count went 16 → 17
  with parity/reachability/smoke/anchor enumerations updated accordingly.
- `px_catalog` is read-only: it never writes files or mutates state
  (locked by unit and MCP tests, including a no-new-files check).
- Offline throughout: no new dependencies; `pnpm verify` ran network-free.
- The single Biome warning (`test/recipe/version-1-2.test.ts:50` non-null
  assertion) is pre-existing and untouched by this phase.

## Primary verification

- Guard: `phase_guard.py --track 20261212-agent-discovery-verbs --phase 1
  --phase-base b242933...` → `ok: true`, squash allowed; outside-Touches files
  are exactly the recorded minimal CLI deviation
  (`src/cli/{args,commands,main}.ts`), same shape as AVI Phase 1.
- Independent `pnpm verify` → exit 0 (typecheck + typecheck:scripts + lint
  with the 1 pre-existing warning + 1353 tests passed + build).
- Independent full coverage run → `src/core/inspect/` 92.48% statements /
  81.98% branches / 100% functions / 91.8% lines; `catalog.ts` 97.05% lines
  (gate 80% met at scope). Global thresholds passed.
- `git diff --name-only` over `test/art/scores.json` and `test/goldens` for
  the phase range → empty (byte-unchanged).
- Tilesets pin accepted: `Recipe.tilemap` is a single optional tilemap whose
  `tileset` member array carries the declared names; per-member entries with
  `tilemap: 0` discriminator satisfy AC-1 and the sorted/name-filterable
  contract, and the deviation from the brief's wording is recorded above from
  source truth.
- Accepted by primary; squashed to single phase commit `d2fa5ac`.
