# Review: Tilemap Rubric Coverage

- **Track:** `20261212-tilemap-rubric-coverage`
- **Type:** `feature`
- **Branch:** `feat/20261212-tilemap-rubric-coverage`
- **Range:** `3e457953bfe98aa071cf5a25885820d0b19bdca4..f66ac98`
- **Date:** `2026-12-12T15:42:08+11:00`
- **Verdict:** `PASS` (round 1 returned `PASS WITH FINDINGS`; all 3 Low findings fixed same-day via the fast path — see History and `verification/phase-R1.md`)

## Summary

Both shipped v1.5 tilemap modes are now rubric-gate candidates: `meadow` (explicit `tiles`) and `shore` (auto-terrain neighbor-mask over grass+sand with corner/edge/interior masks), each with a committed sha256 golden re-render-checked twice by `assets.test.ts`. Gate discovery (`scripts/rubric.mjs` `ASSETS`, `assets.test.ts`) extends seven→nine while the frozen scored record (`test/art/scores.json`, `rubric.test.ts`) correctly stays at seven — no fabricated scores, no live scoring, zero `src/` changes. Reviewer independently recomputed shore masks (grass 18, sand 9, none missing/extra) and confirmed no overlay op intersects a tile-prototype rect. Three Low findings, all mechanical one-liners, fixed before PR (strict mode: no deferrals).

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm verify` (vitest) | pass — 144 files / 1329 tests | integrated run at HEAD `f66ac98`, exit 0; re-run after review fixes, exit 0 |
| coverage | — (none configured) | n/a | `conductor/workflow.md` configures no coverage gate |
| lint | `pnpm lint` (biome) | pass — 1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts:50` | verify output |
| typecheck | `pnpm typecheck` + `pnpm typecheck:scripts` (strict checkJs) | pass | verify output |
| build | `pnpm build` | pass | verify output |

Offline proofs (primary-reproduced, key unset): `meadow`/`shore` `--dry-run` exit 0; unknown asset `nope` exit 1 with nine-name usage. Byte-identical audit vs base: empty diff over `src/`, `scores.json`, all seven asset dirs.

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1, P1.T2 | `test/art/assets.test.ts` (discovery, anchors, calls, goldens) | covered |
| FR-2 | P1.T4 | dry-run exits 0/1; `ASSETS` in `scripts/rubric.mjs` + `assets.test.ts` | covered |
| FR-3 | P1.T3 | `assets.test.ts` double-render hash compare | covered |
| FR-4 | P2.T2 | byte-identical diff audit vs base | covered |
| FR-5 | P1 (additive surface) | diff-scope audit: zero `src/` | covered |
| FR-6 | P2.T3 | dated note `conductor/tech-stack.md:155` | covered |
| NFR-1 | P1.T4 | offline dry-run, no writes (code inspection + exits) | covered |
| NFR-2 | P1.T3 | double-render determinism in tests | covered |
| NFR-3 | P1/P2 | diff vs base limited to planned surface | covered |
| AC-1 | P1 | `pnpm verify` green at each phase + integrated | covered |
| AC-2 | P2.T1 | dry-run exit 0 both assets; unknown exit 1 | covered |
| AC-3 | P2.T2 | empty diff for `scores.json` + seven assets | covered |
| AC-4 | P1.T2 | reviewer-recomputed masks; goldens render clean | covered |
| AC-5 | P2.T3 | tech-stack note present | covered |
| AC-6 | P1/P2 | verify chain runs no scoring script; no key used | covered |

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- <none>

### Low

- **F1 — Stale header count in rubric.mjs**
  - **File:** `scripts/rubric.mjs:3`
  - **What:** Docstring said "seven authored assets" after `ASSETS` grew to nine.
  - **Why:** Misstates gate scope; parallel `assets.test.ts` header was updated.
  - **Fix:** "nine authored assets (seven scored; `meadow`/`shore` await a future human scoring pass)". Applied.
  - **Requirement:** FR-2
  - **Test gap:** none (prose)

- **F2 — Unreachable downstream dry-run branches**
  - **File:** `scripts/rubric.mjs:470`, `scripts/rubric.mjs:566`
  - **What:** Early dry-run return (line 440) made `options.replace || options.dryRun` and the second dry-run block dead code.
  - **Why:** Misleading; suggests dry-run can reach the fetch/write path.
  - **Fix:** Drop `|| options.dryRun`; delete the dead block. Applied.
  - **Requirement:** FR-2, NFR-3
  - **Test gap:** none — behavior identical; dry-run proofs re-run post-fix (exit 0/1 unchanged), full verify green.

- **F3 — Shore design header counts unused material**
  - **File:** `test/art/shore/shore.design.md:3`
  - **What:** Header claimed "Materials 4 (grass, sand, stone, wood)" while parts use three; sibling headers count distinct part materials.
  - **Why:** Inconsistent asset documentation.
  - **Fix:** Header → "Materials 3 (grass, sand, stone)"; line-27 note already explains the unused `wood` palette family. Applied.
  - **Requirement:** FR-1
  - **Test gap:** none

## Overrides

- <none>

## Plan compliance

Both phases verified with checkpoints (`8ec8b66`, `4e7f67a`) and evidence files; every P1/P2 task implemented and checked. Final diff stays within the union of phase `Touches` (`test/art/<asset>/**`, `test/art/*.test.ts` discovery only, `scripts/rubric.mjs`, `conductor/tech-stack.md`) plus conductor track state. Reported deviations were recipe-internal only (palette tones, dominant-tone separation, unused `wood` family) and preserved all spec-mandated structure. The seven-vs-nine split is intentional and reviewed correct: `rubric.test.ts` asserts the frozen scored record, which must not change.

## Out of scope

- Live/credentialed scoring pass for `meadow`/`shore` — future run with `PX_RUBRIC_API_KEY`; explicitly excluded by spec (no fabricated scores).
- RM-10/RM-11 — untouched, remain parked.

## Debt

- <none — strict mode: all in-scope findings fixed; out-of-scope items above need no issue (already tracked by spec exclusion / roadmap parking)>

## Doc sync

`updated` — the track's doc surface is the 2026-12-12 dated note in `conductor/tech-stack.md` (Phase 2 checkpoint `4e7f67a`). Post-review pass: `docs/rubric.md` ("seven assets are scored") and `conductor/product.md` (achieved gate on seven assets / 14 passes) remain literally accurate — `meadow`/`shore` are unscored candidates — so no further doc edits were made; editing them would exceed the spec's approved doc surface.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 0 | 3 | 3 (F1, F2, F3 — fast path, same day) |
