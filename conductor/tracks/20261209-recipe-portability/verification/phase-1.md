# Phase 1 Verification — Embed + Resolution Core

- Track: 20261209-recipe-portability (Recipe Portability)
- Phase: 1 — Embed + Resolution Core
- Date: 2026-12-10
- Branch: chore/20261209-recipe-portability
- Base commit: b6321619fb58a94b128c2c6b4d63d624f436f525
- Head commit (code, before this evidence commit): e0f6db1039056e6b0b0f1e221aeb2ba9f1b680f2
- Result: verified

Task commits:

- P1.T1 `1907d6612608cef7373210dba649bbe4529c32f3` — feat(core): embed style_snapshot in recipe design shape
- P1.T2 `30a90742257fe3217ce13da89a384f77a2689bb4` — feat(core): resolve embedded style_snapshot with path precedence
- P1.T3 `84e30c45fca235edefe4631567e75ed477fe0d3f` — test(design): cover style_snapshot precedence and malformed embeds
- P1.T3 `e0f6db1039056e6b0b0f1e221aeb2ba9f1b680f2` — style(test): format embedded snapshot tests

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| unit (test-first, pre-implementation) | `pnpm vitest run test/design/style.test.ts` | 1 | Red as expected: 8 failed / 16 passed — snapshot unknown-key, missing embedded resolution, no `style_snapshot` acceptance or serialization. |
| unit (phase verification, iteration 1) | `pnpm vitest run test/design/style.test.ts` | 1 | 23 passed / 1 failed: wrong-typed snapshot field errors (`design.allowed_ramps …`) did not name `style_snapshot`; fixed by prefixing the embedded sentinel in `parseEmbeddedStyle`. |
| unit (phase verification, final) | `pnpm vitest run test/design/style.test.ts` | 0 | 24 passed (24) in `test/design/style.test.ts`, including 11 new `embedded style_snapshot` tests. |
| verify_phase (configured, full) | `pnpm verify` | 0 | `tsc --noEmit` clean; `biome check .` clean except 1 pre-existing warning (`test/recipe/version-1-2.test.ts:50` non-null assertion, untouched by this phase); full suite 125 files / 1156 tests passed; build (`tsc -p tsconfig.build.json`) clean. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-2 | Conflicting sources resolve explicit path > embedded snapshot > adjacent file (FR-2). | New tests in `test/design/style.test.ts`: `resolves an @project snapshot with no adjacent style file`, `prefers the embedded snapshot over an adjacent px.style.json`, `lets an explicit style path win and ignores the snapshot` (explicit path wins even with a semantically malformed snapshot present), `reads the adjacent file unchanged when no snapshot is present`. Implementation: `resolveDesign` in `src/core/design.ts` branches explicit-path / `@project`+snapshot / `@project` adjacent file. | PASS |
| AC-3 | A malformed embedded snapshot (unknown key or wrong type) errors loudly and does not fall back (FR-3). | New tests: `rejects a snapshot with an unknown key and never falls back to the file` (valid adjacent `px.style.json` present, still `E_BAD_PARAM` naming `style_snapshot`), `rejects snapshots with wrong-typed values` (`strict`, `min_contrast`, `allowed_ramps`), `rejects a non-object snapshot at the shape check`. Embedded parse goes through `parseProjectStyle` with the `recipe design.style_snapshot (embedded)` sentinel and never reads a file. | PASS |
| FR-2 / FR-3 | Precedence and loud malformed-embed failure at resolution (core). | Covered by AC-2 / AC-3 above; `normalizeDesign` shape-checks the snapshot record only (`checks snapshot shape only in normalizeDesign, leaving style rules to resolution`), so semantic malformation surfaces at resolve. | PASS |
| FR-4 (core) / NFR-2 | No behavior change for recipes without a snapshot. | `reads the adjacent file unchanged when no snapshot is present` (same light fill, same `px.style.json` path, no `style_snapshot` emitted); full `pnpm verify` green with all pre-existing suites passing. | PASS |
| FR-5 (resolution half) | Embedded `strict: true` gates with no adjacent file. | New tests: `gates the strict default from an embedded strict style with no adjacent file` (`resolveStyleStrictDefault(dir, parsed.design.style)` is `true` with no file present; without the resolved style it is `false`) and `leaves the strict default off when the embedded snapshot omits strict`. No change needed in `resolveStyleStrictDefault` — it already prefers the resolved style. | PASS |
| FR-1 shape prerequisite / NFR-1 (serializer part) | `style_snapshot` is a closed `design` field, serialized deterministically when present. | `Design.style_snapshot` + `DESIGN_FIELDS` in `src/core/recipe/types.ts`; deep-copied record shape-check in `normalizeDesign`; `canonicalDesign` in `src/core/recipe/serialize.ts` emits the snapshot only when present with recursively sorted keys. Test: `serializes the snapshot deterministically and round-trips without a style file` (key-order permutations serialize identically; re-parse in an empty directory resolves from the snapshot). | PASS |

Out of scope for this phase (later phases): AC-1/AC-5 (init embedding, moved-recipe render — Phase 2/3), AC-4 golden recurrence (Phase 3), AC-6 docs (Phase 4).

## Golden hash results

No golden files, fixtures, or corpus files were changed in this phase. The full test suite (1156 tests, including the golden suites) passes under `pnpm verify`, so unembedded recipes keep their current bytes (FR-4/NFR-2 core). Golden-hash recurrence for recipes that gain snapshots is Phase 3 work per plan.md.

## Evidence paths

- This report: `conductor/tracks/20261209-recipe-portability/verification/phase-1.md`
- Tests: `test/design/style.test.ts` (new `embedded style_snapshot` describe block, 11 tests)
- Code: `src/core/design.ts`, `src/core/recipe/types.ts`, `src/core/recipe/serialize.ts`

## Deviations

None. All changes stay within the Phase 1 `Touches` list. `src/core/recipe/normalize.ts` needed no edit: recipe normalization already delegates design handling to `normalizeDesign` / `resolveDesign` (`src/core/recipe/parse.ts` closure), so the new field is accepted on both paths without touching the delegation. Tests were written first and run red (8 failures) before implementation, per `conductor/workflow.md`.

## Notes

- `ResolvedDesign.stylePath` for the embedded case reports the exported sentinel `EMBEDDED_STYLE_PATH` (`recipe design.style_snapshot (embedded)` in `src/core/design.ts`), not a filesystem path. The only consumers of `stylePath` are intent-validation hint messages, so no caller can mistake it for a readable file. Malformed-snapshot errors carry this sentinel (and hints rewritten from `px.style.json` to `design.style_snapshot`), so they name the recipe field even though `resolveDesign` has no recipe name in scope; `parse.ts` is outside this phase's Touches.
- The TypeScript property is literally `style_snapshot` so it flows through the existing `DESIGN_FIELDS` closed-key checks and canonical serializer unchanged; the rationale is documented on the `Design` interface.
- One fix iteration during verification: field-level style errors raised inside `parseProjectStyle` (e.g. `design.allowed_ramps must be an array…`) do not carry the style-path prefix, so `parseEmbeddedStyle` prefixes the embedded sentinel when the message does not already name `style_snapshot`.
- `pnpm verify` lint reports one pre-existing warning in `test/recipe/version-1-2.test.ts:50` (non-null assertion); it predates this phase, is outside Touches, and does not fail the check.
