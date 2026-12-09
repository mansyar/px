## Summary

Validation-only hardening of the Godot 4 export contract: the golden hero, a new fully-transparent empty-trim fixture, and the v2 humanoid asset all PASS the same 20 headless GDScript assertions on Godot 4.7.2 and on a downloaded official 4.5.2, with PNG/meta hash invariance proven across import on both versions. No product code changed; the GUI import path is delivered as a pending-user checklist, never a PASS.

## Track

- **ID:** `20261210-godot-export-hardening`
- **Type:** `chore`
- **Spec:** [`conductor/archive/20261210-godot-export-hardening/spec.md`](conductor/archive/20261210-godot-export-hardening/spec.md)
- **Plan:** [`conductor/archive/20261210-godot-export-hardening/plan.md`](conductor/archive/20261210-godot-export-hardening/plan.md)
- **Review:** [`conductor/archive/20261210-godot-export-hardening/review.md`](conductor/archive/20261210-godot-export-hardening/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Exports + 4.7.2 headless cells | Canonical exports + all PASS on 4.7.2 | verified | `754d680` | Validator run-1 authoring defect fixed transparently, both runs recorded; hero byte-identical to November golden |
| 2: Second version + hash invariance | 4.5.2 cells + invariance table | verified | `86d568d` | Official 4.5.2-stable downloaded (GitHub release asset, digest-verified); all hashes identical pre/post import on both versions |
| 3: Record, checklist, audit | Complete record + dated note + clean diff | verified | `bf1a69c` | GUI checklist pending-user; findings F1–F4 recorded-not-fixed; validator transcribed |
| R1: Review fixes | Resolve RF1–RF5 | verified | `64779e8` | Five Low documentation fixes (trivial-fix fast path) |

## Requirements

- [x] `FR-1` — Canonical `--export` of hero, empty-trim, humanoid; pre-import hashes recorded (evidence: `verification/godot-hardening.md` Phase 1)
- [x] `FR-2` — 4.7.2 headless assertions per asset (texture, path/filter/centered, offset/origin, anchors, empty-trim `[0,0]`)
- [x] `FR-3` — Official 4.5.2 downloaded into gitignored evidence dir; provenance recorded; same validator under both binaries
- [x] `FR-4` — PNG/meta hashes unchanged after import in every cell; `scores.json` pre/post equal
- [x] `FR-5` — GUI-import checklist delivered pending-user, never PASS
- [x] `FR-6` — Validation-only: defects recorded (F1–F4), validator defect fixed with both runs recorded, no product re-rolls
- [x] `FR-7` — Committed verification record with per-cell tables, invariance table, transcribed validator
- [x] `NFR-1` — Diff confined to track files + dated tech-stack note (archive state at completion)
- [x] `NFR-2` — Network limited to official Godot download into gitignored evidence dir
- [x] `NFR-3` — `pnpm verify` green
- [x] `AC-1` — Hero PASS on 4.7.2
- [x] `AC-2` — Empty-trim PASS both versions, offset `[0,0]`, no `-0`
- [x] `AC-3` — Humanoid PASS both versions at 32×32
- [x] `AC-4` — Second-version provenance recorded
- [x] `AC-5` — Hash-invariance table complete; scores equal
- [x] `AC-6` — GUI checklist pending-user
- [x] `AC-7` — Dated 2026-12-10 tech-stack note, honest limitations
- [x] `AC-8` — Diff audit confined; `pnpm verify` green

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit/integration/smoke/determinism | `pnpm verify` | pass | `conductor/archive/20261210-godot-export-hardening/verification/integrated.md` |
| lint | `pnpm biome check .` (via verify) | pass | `verification/integrated.md` |
| typecheck | `pnpm exec tsc --noEmit` (via verify) | pass | `verification/integrated.md` |
| build | `pnpm exec tsc -p tsconfig.build.json` (via verify) | pass | `verification/integrated.md` |
| Godot 4.7.2 cells | `godot --headless --script res://validate.gd` | pass (20/20) | `verification/godot-hardening.md` |
| Godot 4.5.2 cells | same validator, downloaded binary | pass (20/20) | `verification/godot-hardening.md` |

## Review

- **Verdict:** `PASS WITH FINDINGS`
- **Rounds:** 1 (+ delta re-review PASS)
- **Fixed:** 5 findings (RF1–RF5, all Low)
- **Accepted/deferred:** 0 (record finding F1 carried as a follow-up candidate in the record, no issue created in-track)

## Deviations and risks

- Humanoid exported from an evidence copy (recipe + root `px.style.json`) because direct export exits 1 `E_STYLE_MISSING` (record F1); documented, bytes unaffected.
- Second binary taken from the official godotengine GitHub release asset instead of TuxFamily (listing unavailable for the path); sha256 verified against the published API digest.
- Validator run-1 defect (runtime abort masked as PASS) found, fixed, and recorded with both runs; no re-roll of product cells.

## Follow-ups

- Humanoid style-snapshot/copy requirement (record F1) — candidate for a future track; none created in-track.
- GUI import checklist completion is pending-user (not a code follow-up).

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migrations, flags, or data changes — reverting restores the prior Conductor state and the dated note only.
