# Phase 2 Verification

- **Track:** 20261209-quality-gate-hygiene
- **Phase:** 2 — Calls-report script
- **Date:** 2026-12-09
- **Branch:** chore/20261209-quality-gate-hygiene
- **Base commit:** 464f8a9f463c739c0d97e8e12858f0951eaf98dd
- **Head commit:** 8cb0e5646dbf170ade81f9f7625e1b8383a4df81
- **Result:** verified

## Commands

| Command | Exit code | Result |
| --- | --- | --- |
| `pnpm calls:report` | 0 | Report over 16 transcripts, 62 calls |
| `pnpm vitest run test/art/calls-report.test.ts` | 0 | 1 test file passed, 6 tests passed |
| `pnpm exec biome check scripts/calls-report.mjs test/art/calls-report.test.ts package.json` | 0 | 3 files checked, no fixes applied |

## Acceptance criteria

| ID | Criterion | Result |
| --- | --- | --- |
| FR-4 | Read-only calls report buckets every transcript call as authoring (`init/draw/edit/fix/frame/anchor`), inspection (`inspect/validate/brief/critique/diff`), or output (`render`), with per-asset and total counts reconciling exactly with transcript lengths | Pass — `pnpm calls:report` reports 16 transcripts / 62 calls with totals authoring 19, inspection 27, output 16, total 62; fixture test reconciles every row against fixture call counts |
| FR-5 | Unknown verbs (including `synthesize`), malformed JSON, missing `calls`, and empty `calls` arrays are hard errors exiting 1 and naming the verb/transcript path; `--asset` filters to one asset and errors when nothing matches; `--root` overrides the default `test/art` root | Pass — fixture tests assert non-zero exit naming the bad verb and path, empty-calls exit 1, `--asset` filtering with filtered totals, and no-match `--asset` error; `--root` drives all fixture runs |
| AC-4 | `pnpm calls:report` succeeds against the committed corpus covering the v1, v2, and personal sets | Pass — 16 transcripts (7 v1, 7 v2, 2 personal) reported |
| AC-5 | Report tests cover valid, unknown-verb, and `--asset`-filtered fixtures deterministically and offline | Pass — 6 tests in `test/art/calls-report.test.ts` pass; temp-fixture trees under the OS tmpdir, cleaned up after the run |

## Evidence

- `pnpm calls:report` output summary: `calls report — 16 transcripts, 62 calls in ...\test\art`, per-asset rows sorted by set (v1, v2, personal) then asset, closing with `total 19 27 16 62` (authoring / inspection / output / total).
- `pnpm vitest run test/art/calls-report.test.ts`: 1 file passed, 6 tests passed (reconciliation across all three sets and buckets, `--asset` filtering, unknown-verb error naming verb and path, empty-calls error, no-match `--asset` error, `--help` exit 0).
- `pnpm exec biome check scripts/calls-report.mjs test/art/calls-report.test.ts package.json`: `Checked 3 files in 8ms. No fixes applied.`
- Commits: `e717fcadc79d9d1f77641b63c348828c1e498a72` (script), `59fd28f552e33fb3d42dfb63adf5e76b154f3c3e` (npm script), `8cb0e5646dbf170ade81f9f7625e1b8383a4df81` (tests).

## Deviations

- `scripts/calls-report.mjs`: the brief describes the v1 set as `<root>/*.calls.json`, but the committed v1 transcripts live at `<root>/<asset>/<asset>.calls.json` (e.g. `test/art/potion/potion.calls.json`). The script therefore scans both `<root>/*.calls.json` and `<root>/<asset>/*.calls.json` (excluding the `v2`/`personal` subtrees, which are scanned as their own sets) so the report covers all 16 committed transcripts. No files outside `Touches` were changed for this.

## Notes

- The script is read-only (directory listing + file reads only; no writes, no network, no credentials) and follows the `scripts/rubric-report.mjs` human-run pattern; it was not added to any coverage or `pnpm verify` gate.
- All 16 committed transcripts were validated before any `--asset` filtering, so a malformed transcript fails the report even when filtered out.
- This evidence file is intentionally left uncommitted for the orchestrator to commit with the state update.

## Primary verification

Independently re-run by the orchestrator on checkpoint `f678912` (squashed from the three reported task commits `e717fca`, `59fd28f`, `8cb0e56`):

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| guard (deterministic) | `phase_guard.py --track 20261209-quality-gate-hygiene --phase 2 --reported-commits e717fca,59fd28f,8cb0e56` | 0 | `ok: true`; working tree clean; no state/secret violations; all 3 changed files within Touches; `can_squash: true` |
| report | `pnpm calls:report` | 0 | 16 transcripts, 62 calls; totals authoring 19 / inspection 27 / output 16 — buckets reconcile per asset and overall |
| unit | `pnpm vitest run test/art/calls-report.test.ts` | 0 | 6/6 tests passed |
| full verify | `pnpm verify` | 0 | 125 files / 1126 tests passed (1 pre-existing non-blocking lint warning) |

Accepted deviation: v1 transcripts live at `<root>/<asset>/<asset>.calls.json`, so the v1 scan covers both layouts (excluding `v2/`/`personal/` subtrees); all 16 committed transcripts are reached.
