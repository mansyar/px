# Phase 1 verification — Re-tier structural rules

- Track: `20261209-lint-severity-tiers` (Lint Severity Tiers)
- Phase: 1 — Re-tier structural rules
- Date: 2026-12-09
- Branch: `feat/20261209-lint-severity-tiers`
- Base commit: `721d993f953b66bbb5ad6beef25767a8d15353db`
- Head commit (implementation): `c24b812c1ba8fbc2e6fb14e7270e917ab595cae4`
  (`feat(lint): promote OUT_OF_BOUNDS and ORPHAN_PIXEL to error`). This evidence
  file is finalized in a follow-up documentation commit on the same branch.
- Result: **verified**

## Commands run

| Layer | Command | Exit | Summary |
|---|---|---:|---|
| unit (test-first, before implementation) | `pnpm vitest run test/lint/rules.test.ts test/lint/framework.test.ts` | 1 | 5 failed / 19 passed — the new `error` assertions and the 11-rule tier pin failed against the old `warning` tiers, as intended |
| unit | `pnpm vitest run test/lint` | 1 | 1 failed / 65 passed — `test/lint/feedback-cli.test.ts` asserted the old `warning` severity for `OUT_OF_BOUNDS` (see Deviations) |
| unit (verification, exact) | `pnpm vitest run test/lint` | 0 | 5 test files passed, 66 tests passed |
| static | `pnpm exec biome check src/lint/bounds.ts src/lint/orphan.ts test/lint/rules.test.ts test/lint/framework.test.ts test/lint/feedback-cli.test.ts` | 1 | import-order error in the new `framework.test.ts` import block; fixed |
| static | `pnpm exec biome check src/lint/bounds.ts src/lint/orphan.ts test/lint/rules.test.ts test/lint/framework.test.ts test/lint/feedback-cli.test.ts` | 0 | 5 files checked, no findings |
| static | `pnpm exec tsc --noEmit` | 0 | typecheck clean |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-1 | Unit tests: bounds and orphan rules emit severity `error` | `test/lint/rules.test.ts`: `OUT_OF_BOUNDS` finding `severity: 'error'`; new truncation test (60 clipped ops → 51 findings, every finding and the marker `error`, marker `count: 60`); `ORPHAN_PIXEL` lone-pixel `severity: 'error'` and stipple test asserts every finding plus the truncation marker is `error`. `test/lint/framework.test.ts` pins all 11 registered tiers. `pnpm vitest run test/lint` exit 0 (66 tests). | pass |
| FR-1 | `OUT_OF_BOUNDS` and `ORPHAN_PIXEL` carry `error`; every other rule keeps its tier | Before/after table below; `src/lint/bounds.ts` and `src/lint/orphan.ts` each changed both the rule `severity` field and the `FindingCollector` severity argument, so normal findings and truncation markers carry `error`. No other `src/lint/` file changed. | pass |
| FR-2 | Blocking semantics already implemented in `lintBlocks` stay untouched | `src/lint/index.ts` is unmodified in this phase (`git diff` for that path empty at implementation commit); existing `lintBlocks` framework tests pass unchanged. | pass |

## P1.T3.1 — Severity audit (before / after, all 11 rules)

Verified directly from each rule's `severity` field and `FindingCollector`
argument in `src/lint/` at base `721d993` (before) and at the implementation
commit (after). `VALUE_COLLISION` reads its tier from the `SEVERITY` constant
in `src/lint/value.ts` (`'warning'` before and after).

| Code | Before (`721d993`) | After (implementation) | Changed |
|---|---|---|---|
| `OUT_OF_BOUNDS` | `warning` | `error` | yes — P1.T1 |
| `ORPHAN_PIXEL` | `warning` | `error` | yes — P1.T2 |
| `JAGGY_LINE` | `info` | `info` | no |
| `LOW_CONTRAST` | `warning` | `warning` | no |
| `VALUE_COLLISION` | `warning` | `warning` | no |
| `BANDING` | `info` | `info` | no |
| `PILLOW_SHADE` | `warning` | `warning` | no |
| `DITHER_NOISE` | `info` | `info` | no |
| `CLUSTER_THIN` | `info` | `info` | no |
| `RAMP_NONMONOTONIC` | `warning` | `warning` | no |
| `SILHOUETTE_LOSS` | `warning` | `warning` | no |

The same after-table is pinned as an executable assertion in
`test/lint/framework.test.ts` (`pins every registered rule to its severity
tier`), so a future accidental re-tier fails the suite.

## Evidence paths

- This report: `conductor/tracks/20261209-lint-severity-tiers/verification/phase-1.md`
- Implementation commit: `c24b812c1ba8fbc2e6fb14e7270e917ab595cae4`

## Deviations

- `test/lint/feedback-cli.test.ts` (outside Touches): one-line update of a
  stale assertion — the `validate` clipping test expected the
  `OUT_OF_BOUNDS` finding at `severity: 'warning'`; it now expects `'error'`.
  Smallest necessary change: the phase verification command
  (`pnpm vitest run test/lint`) includes this file, and it failed on exactly
  that assertion after the re-tier (exit 1, 1 failed / 65 passed) before the
  update.

## Notes

- Only severity strings changed in `src/lint/bounds.ts` and
  `src/lint/orphan.ts` (rule `severity` field plus `FindingCollector`
  argument in each). Finding codes, coords, and messages are untouched;
  `src/lint/index.ts` (`lintBlocks`, ordering) is untouched.
- Truncation markers for both promoted rules carry `error`, proven by the
  stipple test for `ORPHAN_PIXEL` and the new 60-op test for
  `OUT_OF_BOUNDS`.
- Test-first per `conductor/workflow.md`: assertions were updated first and
  observed failing (5 failures) before the implementation change.
- The phase verification contract is `pnpm vitest run test/lint`; the full
  suite, goldens, and CLI/MCP gate behavior are owned by Phases 2–3 and were
  not run or claimed here.

## Primary verification

- Verified by: primary implementer (independent re-run, 2026-12-09T11:53:04Z)
- Result: **pass**
- Head verified: `695c7a3f2700997cd2b1769c4901a06ed439a9bb` (implementation `c24b812` + subagent evidence commit)

| Check | Command / method | Exit | Result |
|---|---|---:|---|
| Phase guard | `phase_guard.py --track 20261209-lint-severity-tiers --phase 1 --phase-base 721d993… --reported-commits c24b812…` | 0 | `ok: true`, no blockers; changed files within Touches plus one declared deviation; clean tree |
| Verification (exact) | `pnpm vitest run test/lint` | 0 | 5 files, 66 tests passed |
| Lint (`verify_phase`) | `pnpm biome check .` | 0 | pass; 1 pre-existing warning in untouched `test/recipe/version-1-2.test.ts` (`noNonNullAssertion`) |
| Typecheck (`verify_phase`) | `pnpm exec tsc --noEmit` | 0 | clean |
| Build (`verify_phase`) | `pnpm exec tsc -p tsconfig.build.json` | 0 | clean |
| AC-1 / FR-1 | `git diff 721d993..c24b812 -- src/lint/` read directly | — | Only the four severity strings changed (`warning` → `error`, rule field + collector in each of `bounds.ts`/`orphan.ts`); codes/coords/messages and `lintBlocks` untouched |
| FR-2 | Same diff; framework `lintBlocks` tests green in the exact run | — | Blocking semantics unchanged |

Deviation accepted: `test/lint/feedback-cli.test.ts` (outside Touches) — one-line
stale-assertion update (`warning` → `error` for `OUT_OF_BOUNDS`) directly caused
by the promotion and required by the phase verification command. Smallest
necessary change; no other out-of-scope edits.

Phase 1 is verified. Phase 2 (profile strict default + effective-strict
plumbing) is next.
