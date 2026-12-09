# Phase 3 Verification — Calibrate subtools + verify closeout (final phase)

- Track: 20261210-script-typing-verify (Script Typing and Verify Coverage)
- Phase: 3 of 3 (final)
- Date: 2026-12-10
- Branch: `refactor/20261210-script-typing-verify`
- Phase base: `bdafac4d790e6cc46c35c250c45b392fda6f4fed`
- Head commit (at report writing): `b9beebf0d465ee22593d34c9fd79745b060e889d`
  - `0950afd` refactor(scripts): add JSDoc types to calibrate subtools (zero behavior change)
  - `ccb2052` build(scripts): expand scripts typecheck to all 8 files and chain into verify
  - `b9beebf` docs(tech-stack): record scripts checkJs strict-parity bar (2026-12-10)
  - This evidence file is committed after the report body was written.
- Result: **verified**

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| typecheck (enumeration, pre-edit) | `pnpm typecheck:scripts` (include temporarily expanded to `scripts/**/*.mjs`, uncommitted) | 1 | Enumerated the pre-edit implicit-any errors in the 3 subtools only (no errors in the Phase 1/2 files); used only to scope annotations. |
| typecheck | `pnpm typecheck:scripts` | 0 | Strict-parity scripts program over all 8 files passes with no output (final re-run in the gate sequence below). |
| lint/format | `pnpm exec biome check scripts/calibrate/ceiling.mjs scripts/calibrate/variants.mjs scripts/calibrate/views.mjs` | 0 | Checked 3 files, no fixes applied. One intermediate run failed exit 1 on the `views.mjs` meta cast layout (formatter would collapse it to one line); hand-formatted that one cast to Biome's printed form and re-ran clean. `biome check --write` was never used. |
| unit (network guard) | `pnpm vitest run test/brief/no-network.test.ts` | 0 | 1 file / 4 tests passed. |
| smoke (Phase 1 leaf re-run) | `node scripts/rubric-report.mjs`, `node scripts/calls-report.mjs`, upscale of the Phase 1 flame fixture — outputs to `.conductor/evidence/script-typing/phase3-post/` | 0 | All three sha256 values byte-identical to the Phase 1 baselines (table below); `test/art/scores.json` sha256 unchanged. |
| full gate | `pnpm verify` | 0 | `typecheck && typecheck:scripts && lint && test && build` all green: 131 test files / 1234 tests passed; Biome reports only the 1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts` (`noNonNullAssertion`). Run last, twice (identical result). |
| syntax | `node --check` on each subtool | 0 | Parse-only check; no subtool was executed in any mode. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-1 | `pnpm typecheck:scripts` exits 0 over all 8 script files at strict parity | Exit 0; `--listFilesOnly` filtered to `scripts/` = **8 files** (recorded in `.conductor/evidence/script-typing/phase3-baseline/listFilesOnly.txt`); `tsconfig.scripts.json` include is now `["scripts/**/*.mjs"]` with no other change and no flag relaxed | Pass |
| AC-2 | `pnpm verify` exits 0 with `typecheck:scripts` chained in | `verify` = `pnpm typecheck && pnpm typecheck:scripts && pnpm lint && pnpm test && pnpm build` (commit `ccb2052`, one-line `package.json` change); `pnpm verify` exit 0 (131 files / 1234 tests) | Pass |
| AC-3 | Offline smoke outputs byte-identical to pre-change baselines; `scores.json` sha256 unchanged | Hash table below: rubric-report, calls-report, and `flame.8x.png` all identical to Phase 1 baselines; `test/art/scores.json` `E5CCE080…828D` unchanged before/after | Pass |
| AC-4 | Suppression audit: zero `@ts-nocheck`; every `@ts-expect-error` justified in one line and counted | Full audit below: 0 `@ts-nocheck`, 7 justified `@ts-expect-error` cumulative (Phase 1: 3, Phase 2: 4, Phase 3: 0 new), 0 blanket-any | Pass |
| AC-5 | `test/brief/no-network.test.ts` green; no script execution added to `verify` | No-network test exit 0 (1 file / 4 tests); `verify` gained `typecheck:scripts` only — no `.mjs` execution (FR-6) | Pass |
| AC-6 | Dated tech-stack note landed; diff audit against the base SHA shows only allowed files | Dated 2026-12-10 note in `conductor/tech-stack.md` (Determinism Tooling section, after the 2026-12-10 Godot export hardening note); diff-audit stat below confined to allowed files | Pass |

## Files in program (8/8)

`pnpm exec tsc -p tsconfig.scripts.json --listFilesOnly` filtered to `scripts/`:

| # | File |
|---|---|
| 1 | `scripts/calibrate.mjs` |
| 2 | `scripts/calibrate/ceiling.mjs` |
| 3 | `scripts/calibrate/variants.mjs` |
| 4 | `scripts/calibrate/views.mjs` |
| 5 | `scripts/calls-report.mjs` |
| 6 | `scripts/rubric-report.mjs` |
| 7 | `scripts/rubric.mjs` |
| 8 | `scripts/upscale.mjs` |

Count: **8** (raw list saved under `.conductor/evidence/script-typing/phase3-baseline/listFilesOnly.txt`).

## Offline-safe invocations (P3.T0)

**None — no subtool was run in any mode, pre- or post-edit.** Each subtool's entry point was read before any run; none has an invocation that provably exits before a file write or subprocess spawn:

| Subtool | Why no safe invocation exists (pre-edit line refs) |
|---|---|
| `scripts/calibrate/ceiling.mjs` | No `--help`/usage/unknown-flag handling. The only argv read is line 358 (`--no-render`), followed immediately by `load()`, `mkdirSync` ×2, per-candidate writes and `render()` spawns (unless `--no-render`, which still writes), and the final `candidates.json` write. Any argv reaches writes/spawns. |
| `scripts/calibrate/variants.mjs` | No `--help`/usage handling. The only argv read is line 353 (`--no-render`), followed immediately by `load()`, `mkdirSync`, per-variant writes and `render()` spawns (unless `--no-render`, which still writes), and the `audit.json` write. |
| `scripts/calibrate/views.mjs` | No argv parsing at all. Top-level code immediately does `mkdirSync`, `pnpm exec tsx src/cli.ts render …` and upscale subprocess spawns, file copy/rename/remove, and the `artifacts.json` write. `--help` triggers all of it. |

Full analysis recorded in `.conductor/evidence/script-typing/phase3-baseline/manifest.txt`. Post-edit re-runs are therefore vacuous for the subtools (the same analysis applies — annotations only, no control-flow change); behavior preservation for them rests on the comment/cast-only diff (see Deviations) plus the `node --check` parse pass. No scoring, probe, view, render, or write mode of any subtool was executed at any point; no credentials were set and no network was used.

## Smoke hashes vs Phase 1 baselines (sha256, PowerShell `Get-FileHash`)

| Artifact | Phase 1 baseline | Phase 3 post | Match |
|---|---|---|---|
| `rubric-report.stdout.txt` (`node scripts/rubric-report.mjs`) | `C07D419825497AEFA58081FCB778F1019693A56D4B95A9A1D82222EADE67C43D` | `C07D419825497AEFA58081FCB778F1019693A56D4B95A9A1D82222EADE67C43D` | Byte-identical |
| `calls-report.stdout.txt` (`node scripts/calls-report.mjs`) | `FAE2C2E5A712623969902FF0743E4DB85EDF3BA5AEC0591DDC7214B1CF304BD2` | `FAE2C2E5A712623969902FF0743E4DB85EDF3BA5AEC0591DDC7214B1CF304BD2` | Byte-identical |
| `flame.8x.png` (upscale of `conductor/archive/20261121-animation-agent-legibility/verification/artifacts/run-1/flame.png`, default 8x, 128x128) | `06AB142C3BAD172A564F50931DD667C07AF918ED7298107B0C41F79CD761CC8F` | `06AB142C3BAD172A564F50931DD667C07AF918ED7298107B0C41F79CD761CC8F` | Byte-identical |
| `test/art/scores.json` | `E5CCE08003A5F35EE8782225275E491D8EDAA2729C871A1BCD685C73166C828D` | `E5CCE08003A5F35EE8782225275E491D8EDAA2729C871A1BCD685C73166C828D` | Unchanged |

Post-edit outputs live in `.conductor/evidence/script-typing/phase3-post/`.

## Suppression audit (full, cumulative)

- `@ts-nocheck` over `scripts/`: **0**.
- `@ts-expect-error`: **7 cumulative** (Phase 1: 3, Phase 2: 4, Phase 3: **0 new** — the subtools needed no suppressions). Every one carries its one-line justification on the same line (verified by grep):

| File:line | Justification (in-code comment) | Phase |
|---|---|---|
| `scripts/rubric-report.mjs:154` | checkJs types catch variables as unknown; the read failure is reported verbatim. | 1 |
| `scripts/calls-report.mjs:165` | checkJs types catch variables as unknown; the read failure is reported verbatim. | 1 |
| `scripts/calls-report.mjs:256` | checkJs types catch variables as unknown; the read failure is reported verbatim. | 1 |
| `scripts/rubric.mjs:300` | checkJs types catch variables as unknown; the read failure is reported verbatim. | 2 |
| `scripts/rubric.mjs:378` | checkJs types catch variables as unknown; the ENOENT probe is read verbatim. | 2 |
| `scripts/rubric.mjs:380` | checkJs types catch variables as unknown; the read failure is reported verbatim. | 2 |
| `scripts/calibrate.mjs:1182` | checkJs types catch variables as unknown; the failure is reported verbatim. | 2 |

- Blanket-any audit: grep of JSDoc types for `{any}`, `Array<any>`, `: any`, `as any`, `<any>`, and any `{…any…}` type expression over `scripts/` = **0**. (A bare word search for `any` hits only the English word in three pre-existing prose comments — "before any scoring call" ×2 and "without any reason" — not types.)
- No `@ts-ignore` or other `@ts-` directives exist in `scripts/` (grep `@ts-` returns exactly the 7 lines above).

## Diff audit vs track base

`git diff --stat abdd14c754616d9fa4c2b0f8dc7bde328101d80c..HEAD` (at `b9beebf`, before this evidence file):

```
 conductor/roadmap.md                               |   2 +-
 conductor/tech-stack.md                            |   2 +
 conductor/tracks.md                                |   1 +
 .../tracks/20261210-script-typing-verify/index.md  |  14 +
 .../20261210-script-typing-verify/metadata.json    |  33 ++
 .../tracks/20261210-script-typing-verify/plan.md   |  53 +++
 .../tracks/20261210-script-typing-verify/spec.md   | 109 ++++++
 .../verification/phase-1.md                        |  81 ++++
 .../verification/phase-2.md                        | 100 +++++
 package.json                                       |   3 +-
 scripts/calibrate.mjs                              | 429 +++++++++++++++++++--
 scripts/calibrate/ceiling.mjs                      | 168 +++++++-
 scripts/calibrate/variants.mjs                     | 200 +++++++++-
 scripts/calibrate/views.mjs                        |  51 ++-
 scripts/calls-report.mjs                           | 101 ++++-
 scripts/rubric-report.mjs                          |  61 ++-
 scripts/rubric.mjs                                 | 162 +++++++-
 scripts/upscale.mjs                                |  37 +-
 tsconfig.scripts.json                              |  19 +
 19 files changed, 1565 insertions(+), 61 deletions(-)
```

Confined to spec-allowed files: `scripts/**`, `tsconfig.scripts.json`, `package.json`, `conductor/tech-stack.md`, and conductor track state (including the roadmap/tracks/index entries from track setup). No `src/`, test, golden, recipe, score, or lockfile changes.

## Tech-stack note

`conductor/tech-stack.md`, Determinism Tooling section: **Dated note (2026-12-10, scripts checkJs typing)**, appended after the 2026-12-10 Godot export hardening note. Records the strict-parity bar (`scripts/**/*.mjs` under `checkJs` via `tsconfig.scripts.json`, flags mirroring `tsconfig.json`, enforced by `pnpm typecheck:scripts` chained into `pnpm verify`, typecheck only — no script execution in verify), closure of the 2026-11-19 accepted debt, and the final suppression count (0 `@ts-nocheck`, 7 `@ts-expect-error`, 0 blanket `any`).

## Deviations

None. All changes stayed inside the brief's Touches (`scripts/calibrate/{ceiling,variants,views}.mjs`, `tsconfig.scripts.json`, `package.json`, `conductor/tech-stack.md`) plus this evidence file and `.conductor/evidence/` artifacts. Specifically:

- Annotations only in the subtools: JSDoc comments and cast wrappers (`/** @type {…} */ (expr)`, runtime no-ops). No extracted locals (the Phase 2 `highMean`/`lowMean` deviation was not repeated), no reordered or merged expressions, no logic/string/order changes. A `git diff -w` review of the three subtools confirms every non-comment changed line is a cast wrapper around the identical original expression; a few casts wrap multi-line expressions with whitespace-only re-wrapping (ceiling `blits`/`hexToRgb`, variants `bases` map and the tuple-cast spread argument, views `meta`). All layouts were hand-formatted to Biome's check output — `biome check --write` was never run.
- No tsconfig flag was relaxed; the only tsconfig change is `include` → `["scripts/**/*.mjs"]`.
- `package.json` change is the single `verify` line (typecheck chained; no script execution, no new dependencies).
- No credentialed/networked/file-writing execution of `rubric.mjs`/`calibrate.mjs`/subtools in any mode; the only `.mjs` executions were the Phase 1 leaf smoke scripts (read-only reports and the fixture upscale into evidence).

## Notes

- Typedef reuse from Phases 1–2 kept consistent where shapes overlap (`ViewsPlan`/`ViewRegistryEntry`/`RecipeMeta`-style names in `views.mjs`; local `Recipe`/`RecipeOp`/`AsciiBlitOp`/`Cell`/`PaletteFamily` shapes in `ceiling.mjs`/`variants.mjs` matching the chest recipe actually read by those scripts). `PaletteFamily.derive` and `RampOptions.lSteps` are optional in the typedefs (ramp-only families and `buildRamp`'s `{}` default exist at runtime); the few `.derive.base` reads and the `lSteps.forEach` call carry narrow cast wrappers instead — no blanket `any`, no suppressions needed.
- `pnpm verify` was run twice in full (identical green result; 131 files / 1234 tests) — once after the tech-stack commit and once as the last step of the brief's exact gate sequence (`typecheck:scripts` → Biome → no-network → `verify`).
- The 1 Biome warning in `test/recipe/version-1-2.test.ts` is pre-existing in an untouched file (also recorded in Phases 1–2) and does not fail the gate.

## Evidence paths

- `.conductor/evidence/script-typing/phase3-baseline/` — `manifest.txt` (P3.T0 no-safe-invocation analysis with code refs), `listFilesOnly.txt` (8-file program listing)
- `.conductor/evidence/script-typing/phase3-post/` — post-edit leaf smoke outputs (`rubric-report.stdout.txt`, `calls-report.stdout.txt`, `flame.8x.png`)
- This report: `conductor/tracks/20261210-script-typing-verify/verification/phase-3.md`

## Primary verification

- Date: 2026-12-10 (~09:44–09:48 +11:00, primary-agent independent verification)
- Phase base: `bdafac4d790e6cc46c35c250c45b392fda6f4fed`; subagent head `5fc22cf` squashed (guard `can_squash: true`) into phase commit `175318a807a45bc6bbc212d604a563f88ef32c3a`.
- Guard: `ok: false` solely on `conductor/tech-stack.md` flagged as a forbidden state file. That file is an explicit Phase 3 Touch (plan P3.T3.1 / FR-7 dated note), so this is a guard false positive on planned scope; no other violations, clean tree.
- Diff audits (primary): `package.json` differs by exactly the `verify` line; `tsconfig.scripts.json` by `include` → `["scripts/**/*.mjs"]` only; subtool `git diff -w` audit (39 non-comment lines) shows only JSDoc cast wrappers/re-wraps around identical expressions — the two line-start cast cases my filter excluded were confirmed present (`variants.mjs:277` assignment, `ceiling.mjs:235` forEach). No extracted locals; `biome --write` not used.
- Independent re-runs by primary: `pnpm typecheck:scripts` exit 0; own `--listFilesOnly` count = **8** script files; own suppression grep — 7 `@ts-expect-error` (each with inline one-line justification), 0 `@ts-nocheck`/`@ts-ignore`, 0 blanket-`any` patterns; leaf smoke re-run hashes identical to Phase 1 baselines (`C07D4198...`, `FAE2C2E5...`, `06AB142C...`); `test/art/scores.json` sha256 `E5CCE080...` unchanged; `pnpm vitest run test/brief/no-network.test.ts` 4 tests passed; `pnpm verify` exit 0 with `typecheck:scripts` chained (131 files / 1234 tests; 1 pre-existing biome warning in untouched test file).
- Subtool execution: primary concurs none was run; the no-safe-invocation analysis (ceiling/variants always write; views has no argv parsing and spawns immediately) is sound on code reading. Behavior evidence for subtools = annotation-only diff + parse/typecheck.
- Verdict: **verified**. All 3 phases complete; recorded in the Phase 3 checkpoint conductor-state commit, followed by doc sync and the mandatory review.
