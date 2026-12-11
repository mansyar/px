# Phase 3 verification — Auto-tiling resolver + surface/determinism audits

Branch: `feat/20261211-tilemap-authoring`. Nothing committed in this phase (per brief);
all changes are working-tree only. Base for additive audit:
`db466574f58e3fe978b8732991593cf869b98b32`.

## P3.T1.1 — Pure auto-tiling resolver (`src/core/tilemap.ts`, new)

`resolveAutoTiles(tilemap: AutoTilemap): number[][]` is a pure exported function.
It imports only the `PxError` value from `./errors.js` and the `AutoTilemap` type
from `./recipe/types.js` — no import of `normalize.ts`, so no cycle
(`normalize.ts` imports the resolver; the resolver never imports back).

Contract (Phase 1 mask encoding, unchanged):

- 8-neighborhood same-terrain blob; bits NW=1, N=2, NE=4, W=8, E=16, SW=32, S=64,
  SE=128; a bit is set iff the in-bounds neighbor's terrain `===` the cell's
  terrain; out-of-bounds neighbors are absent (bit clear).
- `null` terrain cell → `-1`, no mask computed.
- Non-null cell → `auto[terrain][String(mask)]`.
- Input is never mutated; same input → identical output (deterministic, binary-alpha
  only — resolution touches tile indices only).

**Single error site for unmatched masks.** A missing table entry throws
`PxError('E_BAD_PARAM', 'Tilemap terrain "<terrain>" at (<col>, <row>) has neighbor mask <mask>, which has no entry in tilemap.auto["<terrain>"]', 'Add "<mask>": <tileset index> to tilemap.auto["<terrain>"], or add the missing terrain to the tilemap.')`.
There is no silent fallback cell anywhere; this throw in `resolveAutoTiles` is the
only unmatched-mask error site in the codebase.

## P3.T2.1 — Normalize-time rejection (`src/core/recipe/normalize.ts`)

In `normalizeTilemap`, after the existing shape/table/bijection validation, the
code now constructs the `AutoTilemap` and runs `resolveAutoTiles(autoTilemap);`,
discarding the result and letting its `E_BAD_PARAM` propagate. The authored
terrain/auto form is stored verbatim — normalize never rewrites auto recipes into
explicit tiles. Effect: `parseRecipe` (which calls `normalizeRecipe`) rejects an
unmatched-mask auto recipe at parse/normalize time with the resolver's message;
`compileRecipe` re-resolves through the same single site, so a programmatically
built (normalize-bypassing) recipe throws the identical error at compile.

## P3.T1.2 — Bake wiring (`src/core/compile.ts`)

The Phase 2 interim helper `explicitTiles` (which threw `E_BAD_PARAM`
"Auto tilemaps need the auto-tiling resolver, which is not available yet") is
replaced by `resolvedTiles(tilemap)`: `'tiles' in tilemap` → `tilemap.tiles`
(verbatim, unchanged behavior); else → `resolveAutoTiles(tilemap)`. The
"not available yet" error path is deleted entirely. The resolved grid feeds the
existing Phase 2 bottom `tilemap` layer bake unchanged.

## P3.T3.1 — CLI/MCP acceptance audit

Grep of `src/cli` for `ACCEPTED_VERSIONS|LATEST_RECIPE_VERSION|versionRank|1.4|1.5`
(verbatim):

```
src\cli\commands.ts:
  Line 50:   LATEST_RECIPE_VERSION,
  Line 452:       design !== undefined ? '1.2' : parts === undefined ? RECIPE_VERSION : LATEST_RECIPE_VERSION,
```

Grep of `src/mcp` for the same patterns (verbatim):

```
src\mcp\tools.ts:
  Line 224:       'Author animation frames in a v1.4 recipe. The subcommand picks one of add, edit, remove, list, set-duration or move; all other parameters map to the matching px frame flags. Frame 0 is the base and cannot be removed; --from clones the base or another frame, and explicit --ops take precedence over --from. Omit --duration to clear a frame duration.',
  Line 318:       'Write the 1x PNG and return it, with findings and optional metadata. With export=true on a framed recipe (version 1.4 with frames), also writes a single-row <stem>.sheet.png and an additive <stem>.sheet.meta.json beside the normal PNG; the normal PNG stays frame 0 and is unchanged. With html=true, also writes a self-contained animated HTML preview at <stem>.html carrying every frame in order (a static recipe gets a one-frame player); the normal PNG stays frame 0 and is unchanged. With gif=true, also writes an animated GIF at <stem>.gif carrying every frame in order (a static recipe gets a one-frame loop); the normal PNG stays frame 0 and is unchanged. With apng=true, also writes an animated PNG at <stem>.apng carrying every frame in order (a static recipe gets a one-frame loop); the normal PNG stays frame 0 and is unchanged. With --onion <index> on a framed recipe, writes a sibling <stem>.onion<index>.png prev/selected/next strip instead; the normal PNG stays frame 0 and is unchanged.',
```

Findings: no `ACCEPTED_VERSIONS` / `versionRank` gate exists in `src/cli` or
`src/mcp` — version gating lives only in `src/core/recipe`. The two
`src/cli/commands.ts` hits concern only which version `init` writes for a new
recipe, and the `src/mcp/tools.ts` hits are descriptive text about framed (1.4)
recipes. Neither affects passthrough of a v1.5 tilemap recipe. No edits under
`src/cli/**`, `src/mcp/**`, or `src/render/**` were needed (and none were made).
Tilemap references in `src/` remain confined to `src/core/**`
(compile/normalize/types/serialize + the new resolver).

Acceptance fixtures (new files, reusing existing harnesses):

- `test/cli/tilemap-auto.test.ts` — writes v1.5 auto and explicit recipes to a temp
  dir, renders via in-process `runCli(['render', ...])` from `src/cli/main.js`;
  asserts exit 0 + ok envelope, PNG byte-identical to the explicit-tile render,
  decoded 16x16 pixels show stamped terrain and transparent `null` cell, and the
  recipe file is unchanged on disk.
- `test/mcp/tilemap-auto.test.ts` — same fixtures through `callTool('px_render', ...)`
  from `src/mcp/tools.js`; asserts ok envelope, PNG byte-identical auto vs explicit
  through the same tool, decoded stamps, recipe unchanged.

No new CLI verbs, MCP tools, or schemas.

## Tests added / changed

- `test/render/tilemap-auto.test.ts` (new):
  - Resolver pure units: 3x3 all-same grid asserting exact corner/edge/center masks
    (208/248/104/214/255/107/22/31/11) via distinct sentinel table entries —
    proves OOB absent and S/SE/etc. bit positions; checkerboard two-terrain grid
    (different-terrain bits clear, same-terrain diagonal bits set); `null` → `-1`;
    interleaved terrains; determinism (two runs identical) and input not mutated.
  - Unmatched mask: resolver throws `E_BAD_PARAM` naming terrain/mask;
    `parseRecipe` rejects the same recipe at normalize with `E_BAD_PARAM`;
    `compileRecipe` on a programmatically built normalize-bypassing recipe throws
    `E_BAD_PARAM`.
  - Integration: auto recipe compiles to flattened slots/owners and `tilemap`
    layer parts identical to the equivalent explicit-tiles recipe (same
    prototypes/palette), with non-empty terrain cells stamping expected tiles.
- `test/cli/tilemap-auto.test.ts`, `test/mcp/tilemap-auto.test.ts` (new): P3.T3.1
  acceptance fixtures above.
- `test/render/tilemap.test.ts` (ONE permitted edit): the Phase 2 interim test
  "rejects an auto tilemap until the resolver lands (Phase 3)" flipped in place to
  "compiles an auto tilemap identically to its explicit equivalent" (terrain
  `[[grass, stone], [stone, null]]`, auto tables grass `{'0': 0}`, stone
  `{'4': 1, '32': 1}`), asserting layer order and tile/flattened grids equal the
  explicit fixture's `EXPECTED_*` rows. No other existing test was edited.
  (Note: `test/recipe/tilemap.test.ts`, excluded from `pnpm verify`, contains a
  Phase 1 auto fixture whose table omits mask 128 at its (0,0) cell; it would now
  be normalize-rejected. It was left untouched per the no-other-test-edits rule;
  the primary may wish to update it.)

## P3.T3.2 — Additive-compat audit (verbatim)

`git diff --stat db466574f58e3fe978b8732991593cf869b98b32..HEAD`:

```
 conductor/roadmap.md                               |   2 +-
 conductor/tracks.md                                |   1 +
 .../tracks/20261211-tilemap-authoring/index.md     |  16 +
 .../20261211-tilemap-authoring/metadata.json       |  31 ++
 .../tracks/20261211-tilemap-authoring/plan.md      |  61 +++
 .../tracks/20261211-tilemap-authoring/spec.md      | 115 +++++
 .../verification/phase-1.md                        | 164 +++++++
 .../verification/phase-2.md                        | 193 +++++++++
 src/core/compile.ts                                | 220 +++++++++-
 src/core/recipe/normalize.ts                       | 309 ++++++++++++++
 src/core/recipe/serialize.ts                       |  37 ++
 src/core/recipe/types.ts                           |  41 +-
 test/recipe/tilemap.test.ts                        | 403 ++++++++++++++++++
 test/render/tilemap.test.ts                        | 470 +++++++++++++++++++++
 14 files changed, 2048 insertions(+), 15 deletions(-)
```

`git diff db466574f58e3fe978b8732991593cf869b98b32..HEAD -- test/art/scores.json test/goldens`
→ output empty (exit 0). `git diff db466574f58e3fe978b8732991593cf869b98b32 -- test/art/scores.json test/goldens`
(working tree vs base, covering uncommitted changes) → output empty (exit 0).
No modification to `test/art/scores.json` or any golden/fixture dir vs base.

Uncommitted Phase 3 diff summary — `git status --porcelain`:

```
 M conductor/tech-stack.md
 M src/core/compile.ts
 M src/core/recipe/normalize.ts
 M test/render/tilemap.test.ts
?? src/core/tilemap.ts
?? test/cli/tilemap-auto.test.ts
?? test/mcp/tilemap-auto.test.ts
?? test/render/tilemap-auto.test.ts
```

`git diff --stat` (tracked modifications only):

```
 conductor/tech-stack.md      |  2 ++
 src/core/compile.ts          | 18 ++++++++---------
 src/core/recipe/normalize.ts | 11 +++++++++--
 test/render/tilemap.test.ts  | 46 ++++++++++++++++++++++++--------------------
 4 files changed, 44 insertions(+), 33 deletions(-)
```

Pre-1.5 byte-identity proof is the existing golden suite passing under
`pnpm verify` (see below): all golden/fixture/art tests passed; the only failures
were wall-clock timeouts/budgets on this machine, detailed below.

## Tech-stack note

`conductor/tech-stack.md`: appended ONE dated note (2026-12-11, tilemap authoring)
after the 2026-12-10 scripts-typing note, recording schema 1.5 explicit + auto
tilemaps, the bottom `tilemap` layer bake, the pure deterministic
`resolveAutoTiles` resolver with its single `E_BAD_PARAM` unmatched-mask site at
normalize and compile, and that the feature is additive/version-gated with no new
verb, tool, or dependency. Nothing else in the file was touched.

## Verification

Targeted (new + touched suites), synchronous foreground:

```
pnpm vitest run test/render/tilemap-auto.test.ts test/render/tilemap.test.ts test/cli/tilemap-auto.test.ts test/mcp/tilemap-auto.test.ts
```

First run: 2 of the new tests failed on my own fixture arithmetic (checkerboard
(1,1) grass mask is 1 — NW same-terrain — not 0; a helper call shape in the
normalize-rejection test). Both fixed in the new test file only. Second run:
**4 files, 22 tests passed.**

Full `pnpm verify`:

- First run stopped at `lint`: Biome formatter wanted one call collapsed in
  `test/render/tilemap-auto.test.ts` (my file). Fixed that single spot.
- Second run: `typecheck` + `typecheck:scripts` pass; `lint` passes (1 pre-existing
  warning, `test/recipe/version-1-2.test.ts` non-null assertion — unchanged by this
  phase); test suite: **1253 passed, 3 failed (1256 total)**; exit code 1.

The 3 failures are all environmental wall-clock flakes on this machine at
verification time, in unrelated code paths — no assertion failure touches tilemap
code, and every functional test (including all 22 new/updated tilemap tests and
the CLI/MCP acceptance fixtures) passes:

1. `test/benchmarks/performance.test.ts` — the known named flake:
   fastest run 1536.6 ms vs 750 ms budget, median 1708.1 ms vs 1000 ms budget.
2. `test/smoke/binaries.test.ts` — `px binary --help` tsx spawn timed out at the
   5 s test budget.
3. `test/art/assets-v2.test.ts` — digest-render test timed out at 5 s (no digest
   mismatch was reported).

Isolated re-run of `test/smoke/binaries.test.ts` + `test/art/assets-v2.test.ts`
still timed out (binaries then failed 2 spawn tests the same way). Direct timing
of the exact spawn the binaries test uses, `node node_modules/tsx/dist/cli.mjs src/cli.ts --help`,
measured **35.9 s** and **41.9 s** on two consecutive `Measure-Command` runs —
over 7x the 5 s test timeout — confirming machine-load slowness, not a code
regression (all in-process `runCli` tests pass quickly). `test/smoke/mcp-stdio.test.ts`
(the other named flake) passed this run. A `pnpm verify` re-run on a quieter
machine is expected to go green; no `src/` change can fix a 36-42 s process spawn.

## Files changed (Phase 3, uncommitted)

- `src/core/tilemap.ts` (new) — `resolveAutoTiles` pure resolver, single error site.
- `src/core/recipe/normalize.ts` — run resolver in `normalizeTilemap` (result
  discarded, authored form stored verbatim); doc comment updated.
- `src/core/compile.ts` — `explicitTiles` → `resolvedTiles` using the resolver;
  interim throw deleted.
- `test/render/tilemap.test.ts` — the one permitted Phase 2 interim-test flip.
- `test/render/tilemap-auto.test.ts` (new), `test/cli/tilemap-auto.test.ts` (new),
  `test/mcp/tilemap-auto.test.ts` (new).
- `conductor/tech-stack.md` — one dated 2026-12-11 note only.
- This evidence file.

## Primary re-verification (executor)

- Diff inspected: `src/core/tilemap.ts` (new pure resolver), compile wiring
  (`resolvedTiles`), one normalize line (resolver run, result discarded),
  tech-stack dated note, and the single permitted Phase-2 test flip — all faithful
  to the floor. Targeted suites re-run by primary: 4 files, **22/22 passed**.
- Primary fixture correction (this track's own Phase 1 test, excluded from
  verify): `test/recipe/tilemap.test.ts` auto fixture lacked mask entries the
  Phase 3 normalize rejection now requires (grass (0,0) mask 128 via SE; grass
  (1,1) mask 1 via NW). Added `'128': 0` and `'1': 1` to the fixture and expected
  normalized table; suite re-run **16/16 passed**.
- Primary full `pnpm verify`: typecheck + typecheck:scripts + lint pass; tests
  **1254 passed, 2 failed (1256)** — both failures are the two wall-clock
  assertions in `test/benchmarks/performance.test.ts` (full-suite duration
  548 s under concurrent machine load). `pnpm build` run separately: exit 0.
  Isolated re-run of the benchmark file immediately after: **passed (2/2, 4.18 s)**.
  Every functional test passes; the failure is environmental contention, not code.

## Deferred

None.
