# Verification — Recipe Portability (20261209-recipe-portability)

## Phase 1: Embed + Resolution Core — verified 2026-12-10

- Commits: `1907d661`, `30a9074`, `84e30c4`, `e0f6db1`, evidence `bda5f8c`
- Evidence: `verification/phase-1.md`
- Primary independent check: `pnpm vitest run test/design/style.test.ts` — exit 0, 24/24 passed (re-run by primary, 2026-12-10).
- Subagent also ran full `pnpm verify` — exit 0 (1156 tests; 1 pre-existing lint warning in untouched `test/recipe/version-1-2.test.ts:50`).
- Acceptance: AC-2 (explicit > snapshot > adjacent precedence), AC-3 (malformed snapshot errors naming `style_snapshot`, no fallback), FR-4/NFR-2 core (unembedded unchanged), FR-5 resolution half (embedded strict gates without adjacent file).
- Deviations: none. `src/core/recipe/normalize.ts` required no edit (delegates to `normalizeDesign`/`resolveDesign`).

## Phase 2: Init Embedding + Moved-Recipe Proof — verified 2026-12-10

- Commits: `efed179`, `c576339`, evidence `3efb7a9`
- Evidence: `verification/phase-2.md`
- Primary independent check: `pnpm vitest run test/integration/portability.test.ts test/mcp/init-ramps.test.ts test/art/style-contract.test.ts` — exit 0, 10/10 passed (re-run by primary, 2026-12-10).
- Subagent also ran full `pnpm verify` — exit 0 (126 files / 1162 tests; same pre-existing lint warning).
- Acceptance: AC-1 (init embeds resolved `@project` style), AC-5 (lone-move PNG+JSON byte-identical), FR-5 freeze (conflicting adjacent file ignored; counter-proof without snapshot rejected), FR-2 init/integration half (explicit path unembedded and wins).
- Deviations: `test/design/authoring.test.ts` expectations updated for embedded snapshot (outside Phase 2 Touches; smallest necessary — see `verification/phase-2.md`).

## Phase 3: Docs + Final Verification — verified 2026-12-10

- Commits: `54cc3f9`, evidence `6cca7ff`
- Evidence: `verification/phase-3.md`
- Primary independent check: `pnpm verify` at `6cca7ff` — exit 0 (126 files / 1162 tests; 1 pre-existing Biome warning in untouched `test/recipe/version-1-2.test.ts:50`), re-run by primary 2026-12-10.
- Acceptance: FR-6/AC-6 docs (embedded-snapshot section in `docs/art-profiles.md`, `strict` cross-references in `docs/lint-thresholds.md`, dated 2026-12-10 note in `conductor/tech-stack.md`); AC-4/NFR-2 (no `.px.json`/`.sha256` in track diff vs `867ba37a`, golden suites green); diff-scope audit vs track base recorded in `verification/phase-3.md`.
- Deviations: none for Phase 3.

## Integrated verification + review — 2026-12-10

- Integrated re-run at `f7bd779` (all phases): `pnpm verify` exit 0, 126 files / 1162 tests (primary).
- Strict review round 1: BLOCK (F1 High/FR-3 recipe naming; F2 Medium/FR-6 docs overstatement; F3 Medium/FR-5 untested init guard). See `review.md`.
- Review fixes: commit `13338d6` — recipe label threaded into malformed-snapshot errors (`meta.name` via `parseRecipe`; target file at init), docs qualified for the explicit-path shape check, init-preservation integration test. Targeted suites 34/34 (primary re-run).
- Final `pnpm verify` at `13338d6` exit 0 (126 files / 1166 tests; primary re-run after one contended-machine flake run with 2 load-sensitive timeout failures — smoke/benchmark — which passed on re-run; judged machine-contention flake, recorded in `review.md`).
- Strict review round 2 (fresh reviewer): PASS, no findings; all FR/NFR/AC covered; independent `pnpm verify` exit 0. See `review.md`.
- Deviations carried: `test/design/authoring.test.ts` expectation updates (Phase 2, outside Touches, accepted in both review rounds); `src/core/recipe/normalize.ts` untouched with behavior landing via `DESIGN_FIELDS`/`normalizeDesign`/`resolveDesign` (accepted). No `.px.json` corpus or `.sha256` golden files changed vs base `867ba37a` (AC-4/NFR-2).
- Remaining risks: none known. The contended-machine flake observed during fix verification (load-sensitive smoke/benchmark timeouts under parallel worktree load) is environmental; isolated and re-run executions pass.

## Evidence pointers

- `verification/phase-1.md`, `verification/phase-2.md`, `verification/phase-3.md` (per-phase reports)
- `review.md` (strict review rounds 1–2)
- Key tests: `test/design/style.test.ts`, `test/integration/portability.test.ts`, `test/design/authoring.test.ts`
