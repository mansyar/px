# Phase 2 Verification — Scorer + calibrate core (`rubric.mjs`, `calibrate.mjs`)

- Track: 20261210-script-typing-verify (Script Typing and Verify Coverage)
- Phase: 2 of 3
- Date: 2026-12-10
- Branch: `refactor/20261210-script-typing-verify`
- Base commit: `276361f264a9ed9a1602ccb5fd0a94c8749922c2`
- Head commit (at report writing): `4396cf735255d0d2e29668e878ce1e56273a4a90`
  - `13afe71` refactor(scripts): add JSDoc types to rubric.mjs (zero behavior change)
  - `4396cf7` refactor(scripts): add JSDoc types to calibrate.mjs and expand scripts include
  - This evidence file is committed after the report body was written.
- Result: **verified**

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| typecheck (baseline enumeration, pre-edit) | `pnpm typecheck:scripts` (include temporarily expanded locally, uncommitted) | 1 | Enumerated the pre-edit implicit-any / unknown-catch errors in both target files; used only to scope annotations. |
| typecheck | `pnpm typecheck:scripts` | 0 | Strict-parity scripts program (5 files incl. `scripts/rubric.mjs`, `scripts/calibrate.mjs`) passes with no output. |
| lint/format | `pnpm exec biome check scripts/rubric.mjs scripts/calibrate.mjs` | 0 | First run failed exit 1 on formatting of newly added cast lines in `calibrate.mjs` only; fixed with `biome check --write scripts/calibrate.mjs`, then re-ran this exact command clean. |
| behavior (offline-safe invocations) | Six `node` invocations listed below, baseline (P2.T0) and post-edit (P2.T2.2) | 1 each | stdout/stderr/exit byte-identical baseline vs post (18/18 files, sha256 compared). |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-2 (part) | `scripts/rubric.mjs` JSDoc-typed at strict parity, zero behavior change | `pnpm typecheck:scripts` exit 0; commit `13afe71` is comment/JSDoc/cast annotations only; six-invocation byte comparison identical | verified |
| FR-2 (part) | `scripts/calibrate.mjs` JSDoc-typed at strict parity, zero behavior change | `pnpm typecheck:scripts` exit 0; commit `4396cf7` annotations/casts only (plus Biome whitespace reflow and two extracted mean locals with identical values); snapshot/restore and spawning logic untouched | verified |
| FR-2 (part) | `tsconfig.scripts.json` include expanded to 5 explicit files, no other tsconfig changes | Include = Phase 1 three files + `scripts/rubric.mjs` + `scripts/calibrate.mjs`; no flag relaxed; committed in `4396cf7` | verified |
| FR-5 | Suppression policy: no `@ts-nocheck`, no blanket `any`, each `@ts-expect-error` justified and counted | 4 justified suppressions this phase (listed below), 0 `@ts-nocheck` in both files | verified |
| FR-6 | No credentialed/networked execution of rubric/calibrate in any mode | Only the six provably-safe usage/error invocations were executed (below); credential env vars cleared, never set; no scoring, snapshot/restore, recompute, or write modes run | verified |

## Invocations executed (baseline + post, identical)

Safety basis (pre-edit line references recorded in the baseline manifest): rubric argv errors exit in `usage()`/`parseArgs` before
`resolveCredentials()`/fetch/write; calibrate `parseArgs` throws on unknown flags and invalid `--only` before `mkdirSync`/snapshot/`spawnSync`.
Calibrate no-args, `--recompute`, and all scoring/probe/view modes were deliberately **not** run.

| Invocation | Baseline exit | Post exit | stdout | stderr sha256 (both) |
|---|---|---|---|---|
| `node scripts/rubric.mjs` | 1 | 1 | empty | `1B1A35C0BD7C199B784D85196F51D50C308C43207086D656A818E54ED011C262` |
| `node scripts/rubric.mjs --help` | 1 | 1 | empty | `3B70FCCC690CD1FEA0E73466CF9D328D8628699C97E9F67E7E397AE7FD42A49D` |
| `node scripts/rubric.mjs --bogus` | 1 | 1 | empty | `AF574F2E51C7C29176C0AF3E0F305EED5CB3BB205522C77F98128B7BB5EEE871` |
| `node scripts/calibrate.mjs --help` | 1 | 1 | empty | `681C69E96DDFD489B9349E473F3188E7C3577992B9505347F07A7E3063B5E72D` |
| `node scripts/calibrate.mjs --bogus` | 1 | 1 | empty | `2E2072DE278CF40CCEE1C1A0D3147B446E35F2BB23A096B78ECCB2CDDC51F794` |
| `node scripts/calibrate.mjs --only bogus-criterion` | 1 | 1 | empty | `302B716BEB4B40B81C18F7E8C497BD82575D2086D7D579C9B76B1D449412FC21` |

Comparison: 18/18 files (`.stdout.txt`, `.stderr.txt`, `.exit.txt` × 6) sha256-identical between
`.conductor/evidence/script-typing/phase2-baseline/` and `.conductor/evidence/script-typing/phase2-post/`
(empty stdout `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855`, exit `1` `6B86B273FF34FCE19D6B804EFF5A3F5747ADA4EAA22F1D49C01E52DDB7875B4B`).

## scores.json integrity

- Before (Phase 1 value, re-confirmed at P2.T0): `E5CCE08003A5F35EE8782225275E491D8EDAA2729C871A1BCD685C73166C828D`
- After all edits and re-runs: `E5CCE08003A5F35EE8782225275E491D8EDAA2729C871A1BCD685C73166C828D` (unchanged)

## Suppressions this phase (4 × `@ts-expect-error`, 0 × `@ts-nocheck`)

| File:line | Justification (in-code comment) |
|---|---|
| `scripts/rubric.mjs:300` | checkJs types catch variables as unknown; the read failure is reported verbatim. |
| `scripts/rubric.mjs:378` | checkJs types catch variables as unknown; the ENOENT probe is read verbatim. |
| `scripts/rubric.mjs:380` | checkJs types catch variables as unknown; the read failure is reported verbatim. |
| `scripts/calibrate.mjs:1182` | checkJs types catch variables as unknown; the failure is reported verbatim. |

## Evidence paths

- `.conductor/evidence/script-typing/phase2-baseline/` — baseline captures + `manifest.txt` (safety analysis, stderr verbatim, sha256 list)
- `.conductor/evidence/script-typing/phase2-post/` — post-edit captures + `manifest.txt` (18/18 identical statement)
- This report: `conductor/tracks/20261210-script-typing-verify/verification/phase-2.md`

## Deviations

None. All changes stayed inside the brief's Touches (`scripts/rubric.mjs`, `scripts/calibrate.mjs`, `tsconfig.scripts.json`)
plus this evidence file and `.conductor/evidence/` artifacts. `package.json` unchanged (verify chaining is Phase 3);
`scripts/calibrate/*.mjs` subtools untouched (spawned as subprocesses, not imported).

## Notes

- Typedef-name reuse from Phase 1 (`CriterionScore`, `RubricPass`, `RubricAsset`, `RubricVerdict`, `ScoresRecord`) kept consistent
  between `rubric-report.mjs`, `rubric.mjs`, and `calibrate.mjs`; `calibrate.mjs` adds local shapes for options, `spawnSync`
  outcomes, probe/view registries and results, and the calibration report.
- Biome's formatter reflowed several multi-line cast expressions in `calibrate.mjs` (whitespace only). One reflow merged a cast
  across an arithmetic operand and re-broke the typecheck; it was resolved by extracting `highMean`/`lowMean` locals in
  `finalizeEntry` (same property reads, same values), after which typecheck and Biome both pass.
- The first post-edit capture used `cmd` raw redirection and differed from baseline only by LF vs CRLF line endings imposed by
  the baseline's PowerShell redirection; it was discarded and re-captured with PowerShell native redirection, matching baseline
  byte-for-byte (18/18). No invocation ran any scoring, network, credentialed, or file-writing mode at any point.

## Primary verification

- Date: 2026-12-10 (~09:29–09:33 +11:00, primary-agent independent verification)
- Phase base: `276361f264a9ed9a1602ccb5fd0a94c8749922c2`; subagent head `9b8910d` squashed (guard `can_squash: true`) into phase commit `0252b37333855093d17df71aa79e76e3be66acc9`.
- Guard: `phase_guard.py --phase 2 --phase-base 276361f... --reported-commits 13afe71,4396cf7,9b8910d` → `ok: true`, clean tree, no state/secret violations; diff confined to Touches + this evidence file.
- Diff audit (primary): `git diff -w` non-comment lines (86) reviewed individually — all are JSDoc cast wrappers (`/** @type {...} */ (expr)`, runtime no-ops) and Biome re-wrapping of those casts, except the accepted deviation below. Suspicious-looking hunks spot-checked unfiltered and confirmed intact: `writeProbe` reached-filter (`a >= 4 && b >= 4` cast-preserved), `mergeIntoViews` JSON.parse argument (cast-preserved), `finalizeEntry` delta/perPass expressions.
- DEVIATION (accepted, recorded here): in `finalizeEntry`, `entry.high.mean`/`entry.low.mean` were extracted into `highMean`/`lowMean` locals feeding the identical `delta` expression, and Biome's `check --write` reflowed several cast expressions (whitespace only). Same plain property reads, same values, single evaluation; no logic, string, ordering, or output change. The brief asked for annotations only; this minimal extraction arose because Biome reflow merged a cast across an arithmetic operand and re-broke the typecheck. Flagged for the reviewer.
- Independent re-runs by primary: `pnpm typecheck:scripts` exit 0; `pnpm exec biome check scripts/rubric.mjs scripts/calibrate.mjs` exit 0; all six offline-safe invocations re-run by primary (`.conductor/evidence/script-typing/primary-phase2-check/`) — exit 1 each, stdout empty, stderr byte-identical to the P2.T0 baseline (line-ending normalized); `test/art/scores.json` sha256 `E5CCE080...` unchanged.
- Suppressions this phase: 4 justified `@ts-expect-error` (cumulative with Phase 1: 7; final audit in Phase 3), 0 `@ts-nocheck`.
- `pnpm verify` exit 0 (131 test files / 1234 tests passed; 1 pre-existing biome warning in untouched `test/recipe/version-1-2.test.ts`).
- Verdict: **verified** (with the recorded deviation above). Recorded in the Phase 2 checkpoint conductor-state commit.
