# Phase 2 Verification — Init Embedding + Moved-Recipe Proof

- Track: 20261209-recipe-portability (Recipe Portability)
- Phase: 2 — Init Embedding + Moved-Recipe Proof
- Date: 2026-12-10
- Branch: chore/20261209-recipe-portability
- Base commit: aa365a1b4669c63b8e925fe8feeb9ab0980c4c98
- Head commit (code, before this evidence commit): c576339979164c6741a1d466230b177acb154e12
- Result: verified

Task commits:

- P2.T2 `efed1794208b4382543dbcac89fbae3f9a40d72f` — test(integration): prove moved recipes render portably
- P2.T1 `c576339979164c6741a1d466230b177acb154e12` — feat(cli): embed the @project style in new recipes (includes the `test/design/authoring.test.ts` expectation update recorded under Deviations and Biome formatting of the new test)

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| integration (test-first, pre-implementation) | `pnpm vitest run test/integration/portability.test.ts` | 1 | Red as expected: 4 failed / 2 passed. The moved recipe failed `E_STYLE_MISSING` in the empty directory, the conflicting-adjacent case failed `E_INTENT_EDGE`, and no `style_snapshot` was written. (The explicit-path failure in this first run was a wrong accessor in the new test — `parsed.design.light` instead of the `ResolvedDesign` shape `parsed.design.design.light` — corrected before implementing.) |
| integration (phase verification) | `pnpm vitest run test/integration/portability.test.ts` | 0 | 6 passed (6): snapshot present at init and preserved through `draw`; explicit-path style left unembedded; absent `@project` file keeps the `E_STYLE_MISSING` init error and writes nothing; lone-move PNG + metadata JSON byte-identical; conflicting adjacent file ignored (and the same recipe stripped of its snapshot is rejected `E_INTENT_EDGE` by that file, proving the conflict is real); explicit style path wins over the embed. |
| phase verification (brief command) | `pnpm vitest run test/integration/portability.test.ts test/mcp/init-ramps.test.ts test/art/style-contract.test.ts` | 0 | 3 files / 10 tests passed (run twice: once before the authoring-test fix, once at the final head). |
| unit (consequence fix) | `pnpm vitest run test/design/authoring.test.ts test/integration/portability.test.ts test/mcp/init-ramps.test.ts test/art/style-contract.test.ts` | 0 | 4 files / 16 tests passed after updating the three exact-design assertions in `test/design/authoring.test.ts` to expect the embedded snapshot. |
| format | `pnpm biome check --write src/cli/commands.ts src/mcp/tools.ts test/integration/portability.test.ts test/design/authoring.test.ts` | 0 | Formatting applied to the new test (import order, line wrapping); no fixes needed in `authoring.test.ts`. |
| verify_phase iteration 1 (configured, full) | `pnpm verify` | 1 | `tsc --noEmit` clean; `biome check .` clean except 1 pre-existing warning (`test/recipe/version-1-2.test.ts:50` non-null assertion, untouched); full suite 1159 passed / 3 failed — all three in `test/design/authoring.test.ts`, asserting the written design deep-equals the input `DESIGN` object without the now-embedded `style_snapshot`. Fixed by expecting `{ ...DESIGN, style_snapshot }` (see Deviations); build step not reached in this iteration. |
| verify_phase (configured, full, final) | `pnpm verify` | 0 | `tsc --noEmit` clean; `biome check .` clean except the same pre-existing warning; full suite 126 files / 1162 tests passed; build (`tsc -p tsconfig.build.json`) clean. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Init embeds the then-resolved whole style file as the recipe's snapshot (FR-1, FR-5). | `designFromFlag` in `src/cli/commands.ts` (used only by `runInit`, MCP `px_init` included via the CLI path) captures the resolved style when `design.style === '@project'` and the resolved path is not the embedded sentinel, writing the parsed style re-serialized under its snake_case keys into `design.style_snapshot` (`projectStyleSnapshot`); the canonical serializer sorts snapshot keys. Test `embeds the resolved @project style as design.style_snapshot at init` (snapshot deep-equals the written `px.style.json`, survives a subsequent `draw` unchanged). `px_init` tool and `design` parameter descriptions in `src/mcp/tools.ts` document the embedding. | PASS |
| AC-5 | A recipe moved alone to an empty directory re-renders byte-identical PNG+JSON (FR-1, NFR-1). | Test `renders byte-identical PNG and metadata JSON after moving the lone recipe`: init + draw + render with `--export` in temp dir A, copy the lone `.px.json` to empty temp dir B (asserted to contain only the recipe), re-render; exit 0, envelope `sha256` equal, PNG bytes equal, `hero.meta.json` bytes equal. Before this phase the re-render failed `E_STYLE_MISSING`. | PASS |
| FR-5 | Snapshot frozen at init; later edits to the adjacent file do not alter existing recipes; nothing rewrites an existing embed. | Test `ignores a conflicting adjacent px.style.json after the move`: dir B holds a conflicting style (`allowed_ramps: ['unobtainium']`, `edge_vocabulary: ['none']`, different `default_light`/`min_contrast`); the embedded recipe still renders PNG + metadata JSON byte-identical to the origin render. Counter-proof in the same test: the recipe with `style_snapshot` deleted is rejected `E_INTENT_EDGE` by that adjacent file. Capture condition (`resolved.stylePath !== EMBEDDED_STYLE_PATH`) also means an already-embedded snapshot in the design input is never overwritten. | PASS |
| FR-2 (init + integration half) | Explicit style path wins over the snapshot; explicit-path init embeds nothing. | Tests `leaves an explicit-path style unembedded at init` (no `style_snapshot` in the written recipe, light still filled from the explicit file) and `honours an explicit style path over the embedded snapshot` (recipe edited to `style: 'studio.style.json'` with `light` removed and the old top-left snapshot still present renders successfully and resolves `light: bottom-right` from the explicit file, not the embed). Resolution precedence itself was Phase 1 (AC-2). | PASS |
| FR-1 / edge case | No style file: nothing embedded, init error path unchanged. | Test `keeps the init error when the @project style file is absent`: init exits 1 with `E_STYLE_MISSING` and no recipe file is written. | PASS |
| AC-4 | Pre-existing unembedded fixtures render byte-identical to today (FR-4, NFR-2). | No serializer, resolution, or rendering code changed in this phase; recipes without a snapshot take the pre-existing paths. Full `pnpm verify` green (126 files / 1162 tests, including all golden suites) at the final head. Golden-hash recurrence for newly embedded recipes is Phase 3 work per plan.md. | PASS |

Out of scope for this phase (later phases): AC-4 golden recurrence for embedded recipes (Phase 3), AC-6 docs (Phase 3).

## Golden hash results

No golden files, fixtures, or corpus files were changed in this phase, and no recipe bytes change for recipes that do not gain a snapshot at init. The full suite (1162 tests, including the golden suites) passes under `pnpm verify`, evidencing AC-4 for pre-existing unembedded fixtures. The moved-recipe test additionally asserts envelope `sha256` and `hero.meta.json` (which embeds `recipe_hash`) byte-identity across the move.

## Evidence paths

- This report: `conductor/tracks/20261209-recipe-portability/verification/phase-2.md`
- Tests: `test/integration/portability.test.ts` (new, 6 tests); `test/design/authoring.test.ts` (expectations updated, see Deviations)
- Code: `src/cli/commands.ts` (`designFromFlag` capture + `projectStyleSnapshot`), `src/mcp/tools.ts` (`px_init` descriptions)

## Deviations

- `test/design/authoring.test.ts` (outside the Phase 2 `Touches` list): three tests asserted the written design deep-equals the input `DESIGN` object exactly. Init now embeds `design.style_snapshot` for `@project` designs, so those assertions fail by design (3 failures in the first full `pnpm verify`). Smallest necessary change: expect `{ ...DESIGN, style_snapshot: <the px.style.json written by makeDir> }` in the three places and update the two `typeof DESIGN` casts to match. No production code outside `Touches` was touched.

## Notes

- The embed is frozen at init from the resolved `ProjectStyle` (re-serialized under snake_case keys; `default_light`/`strict` only when present), not a raw byte copy of `px.style.json` — per spec Assumption, the canonical serializer already sorts snapshot keys deterministically.
- `designFromFlag` is called only from `runInit`, so MCP `px_init` (which delegates to the CLI) embeds identically to the CLI; init error paths (missing file, style resolution failures) are unchanged because capture happens after successful `resolveDesign`.
- One test-authoring fix before implementation: `parseRecipe` returns a `ResolvedDesign`, so the resolved light is `parsed.design.design.light`, not `parsed.design.light`.
- `pnpm verify` lint reports one pre-existing warning in `test/recipe/version-1-2.test.ts:50` (non-null assertion); it predates this phase, is outside Touches, and does not fail the check.
