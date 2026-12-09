# Phase 1 Verification — Baselines + tsconfig.scripts.json + leaf-script JSDoc typing

- Track: 20261210-script-typing-verify — Script Typing and Verify Coverage
- Phase: 1 of 3 — Baselines + tsconfig.scripts.json + leaf-script JSDoc typing
- Date: 2026-12-10
- Branch: `refactor/20261210-script-typing-verify`
- Base commit: `c4fd9149079f0f6895b74b19ea3736480b0f5a71`
- Head commit (at evidence writing): `9897862` (refactor commit) on top of `394313c` (config commit); this evidence file is committed immediately after, as the final head.
- Result: **verified**

## Commands

| Layer | Command | Exit code | Summary |
|---|---|---|---|
| static | `pnpm typecheck:scripts` | 0 | `tsc -p tsconfig.scripts.json --noEmit` clean over the 3 leaf scripts (re-run after the refactor commit, final state) |
| static | `pnpm exec biome check scripts/rubric-report.mjs scripts/calls-report.mjs scripts/upscale.mjs` | 0 | Checked 3 files, no fixes applied |
| static | `pnpm typecheck` | 0 | Main tsconfig behavior unchanged (FR-3) |
| build | `pnpm build` | 0 | `tsc -p tsconfig.build.json` unchanged (FR-3) |
| smoke | `node scripts/rubric-report.mjs` (baseline) | 0 | stdout saved to `.conductor/evidence/script-typing/phase1-baseline/rubric-report.stdout.txt`; run twice, byte-identical |
| smoke | `node scripts/calls-report.mjs` (baseline) | 0 | stdout saved to `.conductor/evidence/script-typing/phase1-baseline/calls-report.stdout.txt`; run twice, byte-identical |
| smoke | `node scripts/upscale.mjs conductor/archive/20261121-animation-agent-legibility/verification/artifacts/run-1/flame.png --out .conductor/evidence/script-typing/phase1-baseline/flame.8x.png` (baseline) | 0 | Default factor 8, output 128x128; run twice, byte-identical |
| smoke | Same three commands re-run after edits, outputs to `.conductor/evidence/script-typing/phase1-post/` | 0 | All sha256 values identical to baseline (see hashes below); `test/art/scores.json` sha256 unchanged |

Pre-edit `pnpm typecheck:scripts` (before JSDoc typing) failed with the expected implicit-`any`/unknown-catch errors, confirming the baseline state was untyped; after typing it exits 0 without any flag relaxation.

## Acceptance criteria

| Acceptance ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-1 (partial, FR-1/FR-2) | `pnpm typecheck:scripts` exits 0 over all 8 script files at strict parity | Config (`tsconfig.scripts.json`) created at strict parity and `typecheck:scripts` exits 0 — but Phase 1 `include` covers only the 3 leaf files; expansion to all 8 is Phases 2–3 per plan | Partial (by phase design) |
| AC-2 (FR-3) | `pnpm verify` exits 0 with `typecheck:scripts` chained in | `verify` script deliberately untouched this phase (`git diff package.json` shows only the new `typecheck:scripts` line); chaining is Phase 3. Main `pnpm typecheck` and `pnpm build` re-run green | Not applicable this phase |
| AC-3 (FR-4) | Offline smoke outputs byte-identical to pre-change baselines (rubric-report, calls-report, upscale fixture); `scores.json` sha256 unchanged | Baseline/post sha256 table below; all three outputs byte-identical; `scores.json` sha256 unchanged | Pass |
| AC-4 (partial, FR-5) | Zero `@ts-nocheck`; every `@ts-expect-error` justified in one line and counted | Zero `@ts-nocheck`; 3 justified `@ts-expect-error` (counted below) covering the leaf files typed this phase | Pass for Phase 1 scope |
| AC-5 (FR-6) | `test/brief/no-network.test.ts` green; no script execution added to `verify` | No script execution added to `verify` (untouched); no-network test not run this phase (no verify-chain change), unchanged by this phase's diff | Not applicable this phase |
| AC-6 (partial, FR-7/NFR-1) | Dated tech-stack note landed; diff audit against the base SHA shows only allowed files | Diff audit: only `tsconfig.scripts.json` (new), `package.json` (+1 line), and the 3 leaf scripts (comment/JSDoc only — the only deletions are 5 one-line JSDoc headers replaced by typed blocks); tech-stack note is Phase 3 per plan | Partial (by phase design) |

## Baseline / post hashes (sha256, PowerShell `Get-FileHash`)

| Artifact | Baseline | Post-edit | Match |
|---|---|---|---|
| `rubric-report.stdout.txt` (`node scripts/rubric-report.mjs`) | `C07D419825497AEFA58081FCB778F1019693A56D4B95A9A1D82222EADE67C43D` | `C07D419825497AEFA58081FCB778F1019693A56D4B95A9A1D82222EADE67C43D` | Byte-identical |
| `calls-report.stdout.txt` (`node scripts/calls-report.mjs`) | `FAE2C2E5A712623969902FF0743E4DB85EDF3BA5AEC0591DDC7214B1CF304BD2` | `FAE2C2E5A712623969902FF0743E4DB85EDF3BA5AEC0591DDC7214B1CF304BD2` | Byte-identical |
| `flame.8x.png` (upscale of `conductor/archive/20261121-animation-agent-legibility/verification/artifacts/run-1/flame.png`, default 8x, 128x128) | `06AB142C3BAD172A564F50931DD667C07AF918ED7298107B0C41F79CD761CC8F` | `06AB142C3BAD172A564F50931DD667C07AF918ED7298107B0C41F79CD761CC8F` | Byte-identical |
| `test/art/scores.json` | `E5CCE08003A5F35EE8782225275E491D8EDAA2729C871A1BCD685C73166C828D` | `E5CCE08003A5F35EE8782225275E491D8EDAA2729C871A1BCD685C73166C828D` | Unchanged |

Each baseline command was also run a second time before any edits; the two pre-edit runs were byte-identical for all three scripts (no `Date`/random nondeterminism found), so the baseline is a valid byte-compare target. Recorded in `.conductor/evidence/script-typing/phase1-baseline/manifest.txt`.

## Suppression audit

- `@ts-nocheck`: **none** (0).
- `@ts-expect-error`: **3**, each with the same one-line justification on the preceding line — `checkJs types catch variables as unknown; the read failure is reported verbatim.` (comment-only edits cannot narrow a catch variable to `Error`; the scripts then read `error.message` exactly as before):
  - `scripts/rubric-report.mjs:154` — JSON read/parse catch.
  - `scripts/calls-report.mjs:165` — `readDir` catch.
  - `scripts/calls-report.mjs:256` — transcript read/parse catch.
- No `any` on public shapes: types are narrow typedefs from actual usage (`ScoresRecord`/`RubricPass`/`RubricAsset`/`RubricVerdict`/`CriterionScore`/`ReportOptions`; `CallsOptions`/`TranscriptSet`/`TranscriptRef`/`BucketCounts`/`TranscriptSummary`/`TranscriptRow`/`TranscriptCall`/`TranscriptRecord` with `asset: unknown`; `RgbaImage`); exit helpers are `@returns {never}`, which also resolves strict possibly-undefined narrowing without code changes.

## Evidence paths

- `.conductor/evidence/script-typing/phase1-baseline/` — `rubric-report.stdout.txt`, `calls-report.stdout.txt`, `flame.8x.png` (plus second-run determinism copies), `manifest.txt` (gitignored per workflow convention; hashes recorded above).
- `.conductor/evidence/script-typing/phase1-post/` — post-edit re-run outputs for the byte-compare.
- This file: `conductor/tracks/20261210-script-typing-verify/verification/phase-1.md`.

## Deviations

None. All edits stayed within Touches (`tsconfig.scripts.json`, `package.json`, the 3 leaf scripts, evidence under `.conductor/evidence/` and this verification file). No flags were relaxed; no logic, strings, ordering, or formatting of outputs changed (script diffs are JSDoc/comment insertions; the only deletions are 5 single-line JSDoc headers replaced by typed JSDoc blocks). `scripts/rubric.mjs` and `scripts/calibrate.mjs` were never executed; no network access; no new dependencies (`pnpm` only materialized the existing lockfile into `node_modules` on first run).

## Notes

- `tsconfig.scripts.json` mirrors `tsconfig.json` strictness (`strict`, `checkJs`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `skipLibCheck`, `forceConsistentCasingInFileNames`) with `noEmit`, `types: ["node"]`, ES2024 target/lib, `nodenext` module/resolution. `include` lists only the 3 leaf files; later phases expand it to all 8 scripts.
- `package.json` gains `"typecheck:scripts": "tsc -p tsconfig.scripts.json --noEmit"`; the `verify` script is untouched in this phase (Phase 3 chains `typecheck:scripts` in), so no script execution — credentialed or otherwise — entered `pnpm verify`.
- Biome check on the new `tsconfig.scripts.json`/`package.json` also passes (the `include` array is on one line to match the repo's existing tsconfig formatting).

## Primary verification

- Date: 2026-12-10 (~09:18–09:21 +11:00, primary-agent independent re-runs)
- Phase base: `c4fd9149079f0f6895b74b19ea3736480b0f5a71`; subagent head `c6b2706` squashed (guard `can_squash: true`) into phase commit `6804cc607e5a74eb9b1dd8ebf9ed8aa6930d1f96`.
- Guard: `phase_guard.py --track 20261210-script-typing-verify --phase 1 --phase-base c4fd914... --reported-commits 394313c,9897862,c6b2706` → `ok: true`, clean tree, no state/secret violations; changed files confined to Phase 1 Touches + this evidence file.
- Independent re-runs by primary: `pnpm typecheck:scripts` exit 0; fresh smoke runs (raw stdout capture to `.conductor/evidence/script-typing/primary-phase1-check/`) hash-identical to baseline — rubric-report `C07D4198...`, calls-report `FAE2C2E5...`, upscale `flame.8x.png` `06AB142C...`; `test/art/scores.json` sha256 `E5CCE080...` unchanged.
- Comment-only audit: primary diff filter found no non-comment changed lines in `scripts/` (JSDoc insertions only; 5 one-line JSDoc headers replaced).
- `pnpm verify` exit 0 (main typecheck, biome with 1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts`, 131 test files / 1234 tests passed, build).
- Verdict: **verified**. Recorded in the Phase 1 checkpoint conductor-state commit.
