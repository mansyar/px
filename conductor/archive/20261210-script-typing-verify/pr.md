## Summary

Brings all 8 `scripts/**/*.mjs` files under strict-parity typechecking (`tsconfig.scripts.json` with `checkJs`) and chains `typecheck:scripts` into `pnpm verify`. Zero behavior change: script diffs are JSDoc/cast annotations only, leaf smoke outputs are byte-identical to pre-edit baselines, and `test/art/scores.json` is untouched. No script is executed by `verify` — typecheck only.

## Track

- **ID:** `20261210-script-typing-verify`
- **Type:** `refactor`
- **Spec:** [`conductor/archive/20261210-script-typing-verify/spec.md`](conductor/archive/20261210-script-typing-verify/spec.md)
- **Plan:** [`conductor/archive/20261210-script-typing-verify/plan.md`](conductor/archive/20261210-script-typing-verify/plan.md)
- **Review:** [`conductor/archive/20261210-script-typing-verify/review.md`](conductor/archive/20261210-script-typing-verify/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Framework + leaf scripts | Baselines, `tsconfig.scripts.json`, `typecheck:scripts`, type the 3 leaf scripts | verified | `6804cc6` | 3 justified `@ts-expect-error` (catch-variable reads) |
| 2: Scorer + calibrate core | Type `rubric.mjs` + `calibrate.mjs` at strict parity; expand include | verified | `0252b37` | Deviation: two extracted `highMean`/`lowMean` locals + Biome reflow (value-identical); 4 more justified suppressions |
| 3: Calibrate subtools + verify closeout | Type the 3 subtools, include 8/8, chain into `verify`, audits, dated tech-stack note | verified | `175318a` | 0 new suppressions; no subtool has a provably offline-safe invocation, so none was run |

## Requirements

- [x] `FR-1` — `tsconfig.scripts.json` at strict parity (`checkJs`, `noEmit`, Node types)
- [x] `FR-2` — all 8 scripts typecheck (`--listFilesOnly` 8/8)
- [x] `FR-3` — main `typecheck`/`build` unchanged
- [x] `FR-4` — JSDoc-only edits; smoke byte-identical; `scores.json` hash unchanged
- [x] `FR-5` — real types preferred; 7 justified one-line `@ts-expect-error`, 0 `@ts-nocheck`, 0 blanket `any`
- [x] `FR-6` — no script execution in `verify`; no-network test green
- [x] `FR-7` — dated 2026-12-10 `conductor/tech-stack.md` note (parity bar + suppression count)
- [x] `NFR-1` — diff confined to `scripts/**`, `tsconfig.scripts.json`, one-line `package.json` chaining, docs notes, track state
- [x] `NFR-2` — no new dependencies
- [x] `NFR-3` — `verify` stays fast and network-free
- [x] `AC-1`…`AC-6` — covered per `review.md` requirements table

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| typecheck | `pnpm typecheck:scripts` | pass (8/8) | `conductor/archive/20261210-script-typing-verify/verification/phase-3.md` |
| unit/smoke | leaf smokes vs Phase 1 baselines | byte-identical sha256 | `verification/phase-1.md`, `phase-3.md` |
| test | `pnpm vitest run test/brief/no-network.test.ts` | pass (4 tests) | `verification/phase-3.md` |
| lint/build/full | `pnpm verify` | pass (131 files / 1234 tests; 1 pre-existing Biome warning in untouched test) | `verification/phase-3.md`, `review.md` |

Credentialed/networked script paths (`rubric.mjs` scoring, `calibrate.mjs` scoring, subtool modes) were never executed at any point; Phase 2 exercised only six provably offline-safe usage invocations, byte-identical pre/post.

## Review

- **Verdict:** `PASS`
- **Rounds:** 1
- **Fixed:** 0 findings
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- Phase 2 extracted two value-identical locals (`highMean`/`lowMean`) in `calibrate.mjs` plus Biome whitespace reflow, required by a cast-reflow typecheck break; reviewer judged it within the zero-behavior-change bar.
- 7 cumulative `@ts-expect-error` suppressions, each one-line justified (unknown catch-variable member reads); counted in the tech-stack note.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migration, feature-flag, or data rollback concerns: annotations-only plus one verify-chain line.
