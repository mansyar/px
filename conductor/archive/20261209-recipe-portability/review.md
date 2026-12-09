# Review — Recipe Portability (20261209-recipe-portability)

Strict review (`review.strict: true` in `conductor/workflow.md`): warning-or-higher findings block. Two rounds.

## Round 1 — BLOCK (2026-12-10)

Reviewer subagent over `867ba37a..f7bd779`; verdict BLOCK, `pnpm verify` exit 0 (1162 tests). Both deviations accepted (Phase-2 `test/design/authoring.test.ts` expectation updates; `src/core/recipe/normalize.ts` untouched). Findings:

- F1 (High, FR-3): malformed embedded-snapshot errors named only the generic `EMBEDDED_STYLE_PATH` sentinel, never the specific recipe.
- F2 (Medium, FR-6): docs overstated explicit-path behavior ("ignored entirely — not even parsed") while `normalizeDesign` still shape-checks `style_snapshot`.
- F3 (Medium, FR-5): init with an already-embedded `--design` snapshot (capture guard in `designFromFlag`) had no test.

## Fixes — commit `13338d6`

- F1: optional recipe label threaded through `resolveDesign` (from `meta.name` in `parseRecipe`, and the target file at init via `designFromFlag`/`runInit`); malformed-snapshot `PxError` messages name the recipe and `design.style_snapshot`; `stylePath` still reports the `EMBEDDED_STYLE_PATH` sentinel. Tests pin both paths.
- F2: docs qualified (explicit path skips closed-key style validation, but a present `style_snapshot` must still be an object) in `docs/art-profiles.md` and the dated `conductor/tech-stack.md` note; pinning test added.
- F3: integration test — init with an authored `style_snapshot` differing from the adjacent `px.style.json` preserves the authored snapshot and renders from it after a lone move.

## Round 2 — PASS (2026-12-10)

Fresh strict re-review over `867ba37a..13338d6`: verdict PASS, findings none.

- Requirements: FR-1..FR-6, NFR-1..NFR-3, AC-1..AC-6 all covered. F1/F2/F3 resolved; both accepted deviations still stand.
- Checks: `pnpm verify` exit 0 independently (126 files / 1166 tests; 1 pre-existing Biome warning in untouched `test/recipe/version-1-2.test.ts:50`). `git diff --name-only 867ba37a..13338d6`: 23 files, no `.px.json`/`.sha256` corpus files (AC-4/NFR-2).

Note: during fix verification one `pnpm verify` run on this contended machine failed 2 load-sensitive tests (smoke/benchmark timeouts); re-runs by primary and the re-reviewer both exited 0. Judged machine-contention flake, not a code finding.
