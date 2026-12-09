# Review: Godot Export Hardening

- **Track:** `20261210-godot-export-hardening`
- **Type:** `chore`
- **Branch:** `chore/20261210-godot-export-hardening`
- **Range:** `6ef5d1b066ae3a79ef95d11beea805bf5653d92e..7d845e97dddb544d866a4be79000764198c03a16`
- **Date:** `2026-12-10`
- **Verdict:** `PASS WITH FINDINGS`

## Summary

Read-only reviewer found every FR/NFR/AC covered, with the committed record's claims matching the raw evidence in the gitignored evidence dir on every spot-check (hashes, validator outputs, provenance digests, transcribed source). No Critical/High/Medium findings. Five Low documentation/evidence-completeness nits in the record itself were all mechanical and were fixed in Phase R1 (trivial-fix fast path; see History). The validation-only scope held: no `src/`, golden, recipe, or scores change; GUI checklist remains pending-user.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm verify` (vitest) | pass | `verification/integrated.md`; reused (non-Conductor diff since integrated commit `7d845e9` empty); re-run green after R1 fixes |
| coverage | _(separate workflow step; not run — no src change)_ | n/a | Track changes no code; gate unaffected |
| lint | `pnpm biome check .` (via verify) | pass | `verification/integrated.md` |
| typecheck | `pnpm exec tsc --noEmit` (via verify) | pass | `verification/integrated.md` |
| build | `pnpm exec tsc -p tsconfig.build.json` (via verify) | pass | `verification/integrated.md` |
| Godot 4.7.2 cells | `godot --headless --path …/project --script res://validate.gd` | pass (20/20) | `verification/godot-hardening.md` §Phase 1 |
| Godot 4.5.2 cells | same validator, downloaded binary | pass (20/20) | `verification/godot-hardening.md` §Phase 2 |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1 | `verification/godot-hardening.md` hash table vs `hashes-pre-import.txt` | covered |
| FR-2 | P1.T2 | 4.7.2 validator output (20 PASS) | covered |
| FR-3 | P2.T1, P2.T2 | Provenance table; zip digest matches GitHub API; identical validator under both binaries | covered |
| FR-4 | P2.T2 | Pre/post-import hash lists identical both versions; scores hash unchanged | covered |
| FR-5 | P3.T1 | GUI checklist §Phase 3, pending-user | covered |
| FR-6 | P3.T1 | Findings F1–F4 recorded-not-fixed; run-1/run-2 both narrated | covered |
| FR-7 | P1.T2, P3.T2 | Record tables + transcribed validator (text-identical) | covered |
| NFR-1 | P3.T3 | `git diff` vs base: Conductor state + dated note only | covered |
| NFR-2 | P2.T1 | Only official download into gitignored dir; deviation disclosed | covered |
| NFR-3 | P3.T3 | `pnpm verify` exit 0 | covered |
| AC-1..AC-8 | (per plan) | Per-cell tables in record; reviewer coverage table round 1 | covered |

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- <none>

### Low

- **RF1 — Commands block listed the failing direct humanoid export**
  - **File:** `conductor/tracks/20261210-godot-export-hardening/verification/godot-hardening.md:24-27`
  - **What:** Canonical-commands block showed `--file test/art/v2/humanoid/humanoid.px.json`, which exits 1 `E_STYLE_MISSING`; the successful `humanoid-src` command was not shown (failure disclosed adjacent).
  - **Why:** Block does not reproduce the export as written.
  - **Fix:** Show the `humanoid-src` command; annotate the failed direct attempt. **Done in R1.**
  - **Requirement:** FR-1
  - **Test gap:** none

- **RF2 — Exe sha256 values unbacked by a raw hash artifact**
  - **File:** `verification/godot-hardening.md:13,82`
  - **What:** Primary/4.5.2 exe hashes existed only as prose; no hash-list file in evidence dir.
  - **Why:** Provenance hashes not spot-checkable unlike zip/PNG/meta hashes.
  - **Fix:** Store `Get-FileHash` output (`hashes-exe.txt`); values matched the record exactly. **Done in R1.**
  - **Requirement:** FR-3
  - **Test gap:** none

- **RF3 — Import-cache inventory incomplete**
  - **File:** `verification/godot-hardening.md:70,111`
  - **What:** Text said import creates "only" the `.godot/` cache; evidence projects also contain `*.png.import` sidecars and `validate.gd.uid`.
  - **Why:** Inventory inaccurate though confinement claim holds.
  - **Fix:** Reworded to include sidecars/uid. **Done in R1.**
  - **Requirement:** FR-4
  - **Test gap:** none

- **RF4 — Validator run-1 raw output not retained**
  - **File:** `verification/godot-hardening.md:61`
  - **What:** Run-1 abort exists only as narrative; capture was overwritten by the fixed run.
  - **Why:** Abort claim not spot-checkable against raw output.
  - **Fix:** Record now states this plainly. **Done in R1.**
  - **Requirement:** FR-6
  - **Test gap:** none

- **RF5 — Plan overstated transcription check**
  - **File:** `conductor/tracks/20261210-godot-export-hardening/plan.md:50`
  - **What:** "Byte-exactly (programmatically verified)" — the check normalizes CRLF and trailing whitespace; output not stored.
  - **Why:** Method description inaccurate; result itself verified text-identical.
  - **Fix:** Softened wording; check output stored in evidence dir. **Done in R1.**
  - **Requirement:** FR-7
  - **Test gap:** none

## Overrides

- <none>

## Plan compliance

All three phases carry Goal/Depends/Covers/Touches/Verification/Status/Result/Checkpoint/Evidence; checkpoints `754d680`, `86d568d`, `bf1a69c` present; all tasks `[x]` and matching the record. Deviations transparent: humanoid copy-method export (record F1), GitHub release asset instead of TuxFamily (record F3), validator run-1 fix (record Phase 1). No task silently dropped.

## Out of scope

- Record finding F1 (humanoid `E_STYLE_MISSING` on direct export) is a product-usability follow-up candidate for a future track; explicitly not fixed here (validation-only scope, FR-6).
- GUI checklist completion is pending-user by design (FR-5).

## Debt

- <none accepted/deferred from this review; all five Low findings fixed in R1. Record finding F1 carried as follow-up candidate above, no issue created in-track.>

## Doc sync

`updated` — dated tech-stack note landed in Phase 3 (pre-review); post-review sync confirms no further doc change needed (index carries no per-track entries; tracks.md flips at archive).

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 0 | 5 | 5 (Phase R1, `64779e8`) |
