## Summary

Both shipped v1.5 tilemap modes now enter the rubric gate as scored-asset candidates: `meadow` (explicit `tiles` tilemap with drawn layers composited above the bottom tilemap layer) and `shore` (auto-terrain neighbor-mask tilemap over grass+sand exercising corner, edge, and interior masks). Each asset carries a committed sha256 golden that `test/art/assets.test.ts` re-render-checks; the gate asset list extends sevenΓåÆnine while `test/art/scores.json` and all seven existing assets stay byte-identical ΓÇö no scores fabricated, no live scoring run, zero `src/` changes.

## Track

- **ID:** `20261212-tilemap-rubric-coverage`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261212-tilemap-rubric-coverage/spec.md`](conductor/archive/20261212-tilemap-rubric-coverage/spec.md)
- **Plan:** [`conductor/archive/20261212-tilemap-rubric-coverage/plan.md`](conductor/archive/20261212-tilemap-rubric-coverage/plan.md)
- **Review:** [`conductor/archive/20261212-tilemap-rubric-coverage/review.md`](conductor/archive/20261212-tilemap-rubric-coverage/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Assets, goldens, gate wiring | Two standalone tilemap assets; rubric gate 7ΓåÆ9; offline dry-run | verified | `8ec8b66` | Recipe-internal palette/dominant-tone tuning for strict lint; shore grass masks (18) computed per engine bit order |
| 2: Proofs, audits, tech-stack note | Dry-run proof, byte-identical/diff-scope audits, dated note | verified | `4e7f67a` | One dated 2026-12-12 note in `conductor/tech-stack.md` |

## Requirements

- [x] `FR-1` ΓÇö explicit-tiles and auto-terrain assets under `test/art/`, tilesets from existing parts/materials only (test: `test/art/assets.test.ts`)
- [x] `FR-2` ΓÇö rubric gate accepts both new assets; `--dry-run` exits 0 offline (test: `scripts/rubric.mjs` proofs in `verification/phase-2.md`)
- [x] `FR-3` ΓÇö per-asset sha256 goldens, deterministically re-render-checked (test: `test/art/assets.test.ts`)
- [x] `FR-4` ΓÇö `scores.json` and seven existing assets byte-identical; no fabricated scores
- [x] `FR-5` ΓÇö additive only; zero `src/` changes
- [x] `FR-6` ΓÇö one dated 2026-12-12 note in `conductor/tech-stack.md`
- [x] `NFR-1` ΓÇö gate stays offline-capable; no live/credentialed scoring in this track
- [x] `NFR-2` ΓÇö goldens deterministic (double render in tests)
- [x] `NFR-3` ΓÇö diff limited to the planned surface
- [x] `AC-1`ΓÇª`AC-6` ΓÇö see `review.md` requirements table

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test+typecheck+lint+build | `pnpm verify` | pass ΓÇö 144 files / 1329 tests, exit 0 (at each phase, integrated, and post-review-fix) | `conductor/archive/20261212-tilemap-rubric-coverage/verification/integrated.md` |
| offline dry-run | `node scripts/rubric.mjs --asset meadow|shore --dry-run` | pass ΓÇö exit 0 both; unknown asset exit 1 unchanged | `verification/phase-2.md` |

## Media

Rendered with the built CLI at head commit `63f4435` (`render --strict`); envelope sha256 values match the committed goldens (`0166daΓÇª` meadow, `158217ΓÇª` shore). Files are attached via `gh --attach` and not committed.

![meadow ΓÇö explicit 4x4 tiles tilemap, 64x64](https://github.com/user-attachments/assets/d3e9ff8f-c37f-4151-8ea2-fa09f65f7800)

![shore ΓÇö auto-terrain grass/sand 6x5 tilemap, 96x80](https://github.com/user-attachments/assets/b24454ed-7515-4414-a99d-e85f69270260)

## Review

- **Verdict:** `PASS`
- **Rounds:** 1
- **Fixed:** 3 Low findings (F1 stale header count, F2 dead dry-run branches, F3 shore materials count) ΓÇö fast path, strict mode, no deferrals
- **Accepted/deferred:** 0

## Deviations and risks

- Recipe-internal deviations only (documented in phase evidence): palette tones tuned so strict lint passes (backdrop contrast / value separation); shore same-material tiles separated by dominant painted tone plus additive `facing`; shore palette keeps an unused `wood` family for parity (noted in `shore.design.md`) and its header counts the 3 used materials.
- Intentional seven-vs-nine split: `rubric.test.ts` asserts the frozen scored record (`scores.json`) and stays at seven; only gate discovery (`assets.test.ts`, `scripts/rubric.mjs` `ASSETS`) moves to nine. Reviewer judged this correct, not a bug.
- Risk: none to engine/runtime ΓÇö no `src/` change; `scripts/rubric.mjs` change is a dry-run short-circuit plus dead-code removal, behavior-verified.

## Follow-ups

- Live credentialed scoring pass for `meadow`/`shore` (future run with `PX_RUBRIC_API_KEY`) ΓÇö explicitly out of scope here; no scores fabricated.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migration, feature-flag, or data rollback needed: additive test assets + script list; reverting restores the seven-asset gate and removes the two asset dirs.

